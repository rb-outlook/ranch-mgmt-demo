/**
 * Offline photo outbox backed by IndexedDB.
 *
 * When a ranch hand submits a form (inspection or incident) while offline,
 * the photo Blob is stashed here and the Firestore doc is written with an
 * empty photoUrl. When connectivity returns, syncService drains this outbox,
 * uploads each blob to Firebase Storage, and patches the target Firestore doc.
 */

const DB_NAME = 'ranch-outbox';
const DB_VERSION = 1;
const STORE = 'pending_photos';

export interface OutboxEntry {
  id: string;
  blob: Blob;
  filename: string;
  contentType: string;
  targetCollection: string;
  targetDocId: string;
  /**
   * Dot-path within the target doc to set the resulting download URL onto.
   * Examples: 'photoUrl' for an issue, 'items.2.photoUrl' for inspection item index 2.
   */
  targetField: string;
  /** Optional path under storage, defaults to `${targetCollection}/${id}` */
  storagePath?: string;
  createdAt: string;
  attempts: number;
  lastError?: string;
}

export type EnqueueInput = Omit<OutboxEntry, 'id' | 'createdAt' | 'attempts' | 'lastError'>;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not available in this environment'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx(db: IDBDatabase, mode: IDBTransactionMode) {
  return db.transaction(STORE, mode).objectStore(STORE);
}

function generateId(): string {
  // Short unique ID; doesn't need crypto randomness.
  return `ph_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

async function withStore<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => Promise<T> | T
): Promise<T> {
  const db = await openDb();
  try {
    const store = tx(db, mode);
    return await fn(store);
  } finally {
    db.close();
  }
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function enqueue(input: EnqueueInput): Promise<OutboxEntry> {
  const entry: OutboxEntry = {
    id: generateId(),
    createdAt: new Date().toISOString(),
    attempts: 0,
    ...input,
  };
  await withStore('readwrite', (store) => reqToPromise(store.put(entry)));
  return entry;
}

export async function list(): Promise<OutboxEntry[]> {
  return withStore('readonly', (store) => reqToPromise(store.getAll()) as Promise<OutboxEntry[]>);
}

export async function count(): Promise<number> {
  return withStore('readonly', (store) => reqToPromise(store.count()));
}

export async function remove(id: string): Promise<void> {
  await withStore('readwrite', (store) => reqToPromise(store.delete(id)));
}

export async function markAttempt(id: string, error?: string): Promise<void> {
  await withStore('readwrite', async (store) => {
    const existing = (await reqToPromise(store.get(id))) as OutboxEntry | undefined;
    if (!existing) return;
    existing.attempts += 1;
    existing.lastError = error;
    await reqToPromise(store.put(existing));
  });
}
