/**
 * Photos waiting for a connection. A photo chosen while offline (or while the server cannot be reached) is kept in
 * IndexedDB on this device, then uploaded when the connection returns. The photo id is chosen here, so an upload
 * that is sent twice changes nothing. Storage can be missing or throw (private mode): then nothing is queued and
 * the caller reports the failure as before. Each photo carries the account that chose it and is sent only under that
 * account; sign-out removes that account's photos (clearPhotoQueue), like the drafts.
 */
import { checkAccount, lastAccountId } from './account.js';
import { getEntry, uploadPhoto } from './api.js';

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
 * @property {string | null} [owner]  The account's id; absent on photos queued by an earlier version.
 * @property {number} [refused]  The status of a final refusal: the photo stays here until the person decides.
 */

/**
 * @param {number} status  The upload's status; 0 when the server could not be reached.
 * @returns {boolean}  True when a later try can succeed, so the photo keeps waiting.
 */
export function keepsPhoto(status) {
  return status === 0 || status === 401 || status === 429 || status >= 500;
}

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
 * @param {Omit<QueuedPhoto, 'queuedAt'|'owner'>} photo
 * @param {string | null} [owner]  The account that chose it.
 * @returns {Promise<boolean>}  True when it is kept.
 */
export async function queuePhoto(photo, owner = lastAccountId()) {
  const done = await run('readwrite', (s) => s.put({ ...photo, owner, queuedAt: Date.now() }));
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
 * Upload every waiting photo, oldest first. A photo leaves the queue only when the server has it. A missing
 * connection, a sign-in prompt, a rate limit or a server fault keeps it and stops; a final refusal (the story is
 * gone or full, the file is not accepted) keeps it marked `refused`, for the person to see and decide.
 * Dispatches "tc:photos-synced" on the window when anything was sent or refused.
 * @returns {Promise<number>}  How many photos reached the server.
 */
export async function flushPhotos() {
  if (flushing) return 0;
  flushing = true;
  let sent = 0;
  let refused = 0;
  try {
    for (const p of await waitingPhotos()) {
      if (p.refused) continue;
      const who = await checkAccount();
      if (who.status !== 'in') break;
      if (p.owner && p.owner !== who.id) continue;
      // A photo with no owner goes only to a story this account can open; otherwise it is kept.
      if (!p.owner && !(await getEntry(p.entryId)).ok) continue;
      const res = await uploadPhoto({ id: p.id, entryId: p.entryId, blob: p.blob, takenAt: p.takenAt, place: p.place }, p.owner || who.id);
      if (res.ok) {
        sent += 1;
        await run('readwrite', (s) => s.delete(p.id));
      } else if (keepsPhoto(res.status)) break;
      else {
        refused += 1;
        await run('readwrite', (s) => s.put({ ...p, refused: res.status }));
      }
    }
  } finally {
    flushing = false;
  }
  if (sent || refused) window.dispatchEvent(new CustomEvent('tc:photos-synced'));
  return sent;
}

/**
 * The person asks to try a story's refused photos again (after making room, or bringing the story back).
 * @param {string} entryId  The story.
 * @returns {Promise<void>}
 */
export async function retryPhotos(entryId) {
  for (const { refused, ...p } of await waitingPhotos(entryId)) if (refused) await run('readwrite', (s) => s.put(p));
  await flushPhotos();
}

/**
 * The person removes a story's refused photos from this device.
 * @param {string} entryId  The story.
 * @returns {Promise<void>}
 */
export async function dropRefused(entryId) {
  for (const p of await waitingPhotos(entryId)) if (p.refused) await run('readwrite', (s) => s.delete(p.id));
}

/**
 * Remove one account's waiting photos (sign-out). Another account's photos are never removed.
 * @param {string} owner  The account's id.
 * @returns {Promise<void>}
 */
export async function clearPhotoQueue(owner) {
  for (const p of await waitingPhotos()) if (p.owner === owner) await run('readwrite', (s) => s.delete(p.id));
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
