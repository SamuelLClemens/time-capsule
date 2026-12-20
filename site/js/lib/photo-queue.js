/**
 * Photos waiting for a connection. A photo chosen while offline (or while the server cannot be reached) is kept in
 * IndexedDB on this device, then uploaded when the connection returns. The photo id is chosen here, so an upload
 * that is sent twice changes nothing. Storage can be missing or throw (private mode): then nothing is queued and
 * the caller reports the failure as before. Sign-out empties the queue (clearPhotoQueue), like the drafts.
 */
import { uploadPhoto } from './api.js';

const DB_NAME = 'be4now-outbox';
const STORE = 'photos';

/**
 * @typedef {Object} QueuedPhoto
 * @property {string} id
 * @property {string} entryId
 * @property {Blob} blob
 * @property {string | null} takenAt
 * @property {{ lat: number, lng: number } | null} place
 * @property {number} queuedAt
 */

/** @type {Promise<IDBDatabase | null> | null} */
let opened = null;
let flushing = false;

/**
 * @returns {Promise<IDBDatabase | null>}  The database, or null when this browser cannot keep one.
 */
function open() {
  if (opened) return opened;
  opened = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => { req.result.createObjectStore(STORE, { keyPath: 'id' }); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return opened;
}

/**
 * Run one request against the store.
 * @template T
 * @param {'readonly'|'readwrite'} mode
 * @param {(s: IDBObjectStore) => IDBRequest<T>} make
 * @returns {Promise<T | null>}  The result, or null on any failure.
 */
async function run(mode, make) {
  const db = await open();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const req = make(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Keep a photo on this device until it can be uploaded.
 * @param {Omit<QueuedPhoto, 'queuedAt'>} photo
 * @returns {Promise<boolean>}  True when it is kept.
 */
export async function queuePhoto(photo) {
  const done = await run('readwrite', (s) => s.put({ ...photo, queuedAt: Date.now() }));
  if (done === null) return false;
  try { await navigator.storage?.persist?.(); } catch { /* a refusal changes nothing */ }
  return true;
}

/**
 * @param {string} [entryId]  Only this story's photos; all when left out.
 * @returns {Promise<QueuedPhoto[]>}  The waiting photos, oldest first.
 */
export async function waitingPhotos(entryId) {
  const all = /** @type {QueuedPhoto[] | null} */ (await run('readonly', (s) => s.getAll())) ?? [];
  return all.filter((p) => !entryId || p.entryId === entryId).sort((a, b) => a.queuedAt - b.queuedAt);
}

/**
 * Upload every waiting photo, oldest first. A photo leaves the queue when the server has it or refuses it for good
 * (the story is gone, the file is not accepted); a missing connection or a sign-in prompt keeps it and stops.
 * Dispatches "tc:photos-synced" on the window when anything was sent.
 * @returns {Promise<number>}  How many photos reached the server.
 */
export async function flushPhotos() {
  if (flushing) return 0;
  flushing = true;
  let sent = 0;
  try {
    for (const p of await waitingPhotos()) {
      const res = await uploadPhoto({ id: p.id, entryId: p.entryId, blob: p.blob, takenAt: p.takenAt, place: p.place });
      if (res.ok) sent += 1;
      else if (res.status === 0 || res.status === 401 || res.status === 429 || res.status >= 500) break;
      await run('readwrite', (s) => s.delete(p.id));
    }
  } finally {
    flushing = false;
  }
  if (sent) window.dispatchEvent(new CustomEvent('tc:photos-synced'));
  return sent;
}

/**
 * Remove every waiting photo (sign-out: the next person on this device starts clean).
 * @returns {Promise<void>}
 */
export async function clearPhotoQueue() {
  await run('readwrite', (s) => s.clear());
}

/**
 * Upload waiting photos now, when the connection returns and when the app is opened again.
 * @returns {void}
 */
export function initPhotoQueue() {
  flushPhotos();
  window.addEventListener('online', () => { flushPhotos(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) flushPhotos(); });
}
