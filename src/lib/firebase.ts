import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore,
  enableIndexedDbPersistence,
  collection,
  getDocs,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

// initializeApp only accepts standard FirebaseOptions.
// Standard properties are extracted, and extra config (like databaseId) is passed directly to getFirestore.
const app = initializeApp(firebaseConfig as any);

export const auth = getAuth(app);
export const db = (firebaseConfig as any).firestoreDatabaseId
  ? getFirestore(app, (firebaseConfig as any).firestoreDatabaseId)
  : getFirestore(app);
export const storage = getStorage(app);

// Offline persistence: caches reads + queues writes in IndexedDB so the app
// functions without connectivity. Single-tab by design; multi-tab would need
// enableMultiTabIndexedDbPersistence.
enableIndexedDbPersistence(db).catch((err) => {
  if (err.code === 'failed-precondition') {
    console.warn('Firestore persistence: another tab has it enabled (multi-tab not supported here).');
  } else if (err.code === 'unimplemented') {
    console.warn('Firestore persistence: browser does not support required features.');
  }
});

/**
 * Warm the Firestore IndexedDB cache with reference data the app needs
 * for offline work: stations + checklist templates. Called from AuthContext
 * after a successful sign-in while online. Silent on offline or failure.
 */
export async function prefetchReferenceData(): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  try {
    await Promise.all([
      getDocs(collection(db, 'stations')),
      getDocs(collection(db, 'checklistTemplates')),
    ]);
  } catch {
    // Non-fatal — user may still be able to work with whatever is cached.
  }
}
