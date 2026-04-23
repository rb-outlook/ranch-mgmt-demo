/**
 * Drains the offline photo outbox: uploads each queued Blob to Firebase Storage,
 * patches the resulting download URL onto the target Firestore doc, removes the
 * entry. Triggered on app boot, window.online, and via manual retry.
 *
 * Pub/sub: components can subscribe for pending-count updates to render a badge.
 */

import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { doc, updateDoc } from 'firebase/firestore';
import { db, storage } from './firebase';
import { list, remove, markAttempt, count, OutboxEntry } from './offlineOutbox';

const MAX_ATTEMPTS = 8;
/** Exponential backoff: 1s, 2s, 4s, 8s, ..., capped at ~5 minutes. */
function backoffMs(attempts: number): number {
  return Math.min(300_000, 1000 * Math.pow(2, attempts));
}

export interface SyncStatus {
  pending: number;
  draining: boolean;
  lastError?: string;
}

type Listener = (s: SyncStatus) => void;
const listeners = new Set<Listener>();
let currentStatus: SyncStatus = { pending: 0, draining: false };

function emit() {
  listeners.forEach((l) => l(currentStatus));
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  listener(currentStatus);
  return () => {
    listeners.delete(listener);
  };
}

export async function refreshPendingCount(): Promise<number> {
  try {
    const n = await count();
    currentStatus = { ...currentStatus, pending: n };
    emit();
    return n;
  } catch {
    return currentStatus.pending;
  }
}

/**
 * Build a nested Firestore update payload from a dot-path field.
 * Firestore's updateDoc natively supports dot-path keys for nested maps
 * (but not for array indices). For array element fields like `items.2.photoUrl`
 * we fall back to rewriting the whole array.
 */
function buildUpdate(
  targetField: string,
  value: string,
  docSnapshot?: Record<string, any>
): Record<string, any> {
  if (!/\.\d+\./.test(targetField)) {
    // Simple dot path (no array index) — Firestore handles nested map keys natively.
    return { [targetField]: value };
  }
  if (!docSnapshot) {
    // Without the current doc we can't safely rewrite an array — caller must fetch first.
    throw new Error('Array-index updates require the current doc snapshot');
  }
  const parts = targetField.split('.');
  // Walk/clone path, mutate terminal, return top-level array replacement.
  const topKey = parts[0];
  const cloned = JSON.parse(JSON.stringify(docSnapshot[topKey] ?? []));
  let cursor: any = cloned;
  for (let i = 1; i < parts.length - 1; i++) {
    const p = parts[i];
    const idx = /^\d+$/.test(p) ? Number(p) : p;
    cursor = cursor[idx as any];
  }
  cursor[parts[parts.length - 1]] = value;
  return { [topKey]: cloned };
}

async function uploadOne(entry: OutboxEntry): Promise<void> {
  const path = entry.storagePath ?? `${entry.targetCollection}/${entry.id}_${entry.filename}`;
  const storageRef = ref(storage, path);
  const result = await uploadBytes(storageRef, entry.blob, { contentType: entry.contentType });
  const url = await getDownloadURL(result.ref);

  const docRef = doc(db, entry.targetCollection, entry.targetDocId);

  if (/\.\d+\./.test(entry.targetField)) {
    // Array-index path — fetch, rewrite the array, updateDoc.
    const { getDoc } = await import('firebase/firestore');
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      throw new Error(`Target doc ${entry.targetCollection}/${entry.targetDocId} not found`);
    }
    const update = buildUpdate(entry.targetField, url, snap.data() as any);
    await updateDoc(docRef, update);
  } else {
    await updateDoc(docRef, buildUpdate(entry.targetField, url));
  }
}

let draining = false;

/**
 * Try to drain the outbox. Safe to call repeatedly; re-entrant calls are no-ops.
 * Returns the number of entries successfully uploaded.
 */
export async function tryDrain(): Promise<number> {
  if (draining) return 0;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    await refreshPendingCount();
    return 0;
  }
  draining = true;
  currentStatus = { ...currentStatus, draining: true };
  emit();

  let uploaded = 0;
  try {
    const entries = await list();
    for (const entry of entries) {
      // Skip entries that aren't due yet (backoff window).
      const dueAt = new Date(entry.createdAt).getTime() + backoffMs(entry.attempts);
      if (entry.attempts > 0 && Date.now() < dueAt) continue;
      if (entry.attempts >= MAX_ATTEMPTS) continue; // dead-letter; surface via UI later

      try {
        await uploadOne(entry);
        await remove(entry.id);
        uploaded += 1;
      } catch (err: any) {
        const msg = err?.message || String(err);
        await markAttempt(entry.id, msg);
        currentStatus = { ...currentStatus, lastError: msg };
        // Stop draining on likely-network errors to avoid spinning through the queue.
        if (
          msg.includes('offline') ||
          msg.includes('network') ||
          msg.includes('Failed to fetch')
        ) {
          break;
        }
      }
    }
  } finally {
    draining = false;
    await refreshPendingCount();
    currentStatus = { ...currentStatus, draining: false };
    emit();
  }
  return uploaded;
}

let wired = false;

/**
 * Wire up global triggers: online-event + a periodic retry tick for backoff recovery.
 * Call once from App on mount.
 */
export function startSyncService() {
  if (wired) return;
  wired = true;

  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => {
      tryDrain().catch(() => {});
    });
    // Light periodic poke while the app is open, catches backoff-delayed retries.
    setInterval(() => {
      if (navigator.onLine) tryDrain().catch(() => {});
    }, 30_000);
  }

  // Initial boot drain attempt.
  tryDrain().catch(() => {});
  refreshPendingCount().catch(() => {});
}
