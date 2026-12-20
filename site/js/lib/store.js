/**
 * The local store. What a person types is saved here first, on this device, and uploaded after; an upload that
 * fails is retried, so words are never lost to a lost connection, a reload or an update.
 *
 * Storage is written only when there is something to keep; sign-out removes it (clearPersonalData).
 * Storage holds one JSON document under "tc.drafts" and its schema version under "tc.schema". A new version of
 * the shape adds a function to MIGRATIONS (additive: never drop what a person typed). Storage can throw
 * (private mode, a full disk); then drafts live in memory for this visit and `isDurable()` says so.
 */
import { createEntry, updateEntry } from './api.js';
import { clearPhotoQueue, initPhotoQueue } from './photo-queue.js';

/**
 * @typedef {Object} Draft
 * @property {string} id  The entry id (chosen here for a new entry, so a retry is harmless).
 * @property {'new'|'edit'} kind  'new' is not on the server yet; 'edit' changes an entry that is.
 * @property {string} text
 * @property {string} date  YYYY, YYYY-MM or YYYY-MM-DD.
 * @property {string} language
 * @property {string} [collection]  A trip (or other collection) the note belongs to; the default collection when absent.
 * @property {number} [lat]  The place, only when the person turned it on for a trip note.
 * @property {number} [lng]
 * @property {number} [notedAt]  Seconds since 1970 when the note was made, so a note made offline keeps its time.
 * @property {'open'|'pending'} state  'open' is still being typed; 'pending' waits for upload.
 * @property {boolean} [saved]  The person has pressed Save on it, so it has its own place in My stories and never
 *   comes back into a new page, even while later words are still being typed.
 * @property {string} [error]  Set when the server refused this draft; it is kept, never discarded.
 * @property {number} rev  Counts changes, so an upload never removes words typed after it began.
 * @property {number} savedAt  Milliseconds since 1970.
 */

/** @typedef {'saved'|'offline'|'signedout'|'error'} SyncResult */

const KEY = 'tc.drafts';
const SCHEMA_KEY = 'tc.schema';
/** Device-level marker (not personal data, survives sign-out): the browser was already asked to keep our storage. */
const PERSIST_KEY = 'tc.persistAsked';

/** One function per schema version; each takes the stored document of the version before and returns the next. */
const MIGRATIONS = [
  /** @param {any} doc  Version 0 (nothing stored) becomes version 1: a map of drafts by entry id. */
  (doc) => (doc && typeof doc === 'object' && doc.drafts ? doc : { drafts: {} }),
];
export const SCHEMA_VERSION = MIGRATIONS.length;

/** @type {{ drafts: Record<string, Draft> } | null} */
let memory = null;
let durable = true;
/** @type {Promise<unknown> | null} */
let queue = null;
let retryDelay = 15000;
/** @type {ReturnType<typeof setTimeout> | null} */
let retryTimer = null;

/**
 * @returns {{ drafts: Record<string, Draft> }}  The stored document, migrated to the current schema.
 */
function load() {
  if (memory) return memory;
  /** @type {any} */
  let doc = null;
  let version = 0;
  let stored = false;
  try {
    version = Number(localStorage.getItem(SCHEMA_KEY)) || 0;
    const raw = localStorage.getItem(KEY);
    doc = raw ? JSON.parse(raw) : null;
    stored = raw !== null;
  } catch {
    durable = false;
  }
  if (version > SCHEMA_VERSION) version = SCHEMA_VERSION; // written by a newer copy: read what we understand
  for (let v = version; v < SCHEMA_VERSION; v += 1) doc = MIGRATIONS[v](doc);
  /** @type {{ drafts: Record<string, Draft> }} */
  const loaded = doc && doc.drafts ? doc : { drafts: {} };
  memory = loaded;
  if (stored) persist(); // write back a migration, but never create the keys just by reading (sign-out removes them)
  return loaded;
}

/**
 * Write the document to storage; a failure keeps the drafts in memory and marks the store as not durable.
 * @returns {void}
 */
function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(memory));
    localStorage.setItem(SCHEMA_KEY, String(SCHEMA_VERSION));
  } catch {
    durable = false;
  }
}

/**
 * Ask the browser once, when the first thing is saved on this device, not to evict our storage under pressure.
 * Quiet by design: an unsupported browser, a refusal or an error changes nothing and shows nothing.
 * @returns {void}
 */
export function requestPersistence() {
  try {
    if (localStorage.getItem(PERSIST_KEY)) return;
    localStorage.setItem(PERSIST_KEY, '1');
    const storage = navigator.storage;
    if (!storage || typeof storage.persist !== 'function') return;
    Promise.resolve(storage.persist()).catch(() => {});
  } catch {
    /* storage blocked or an old browser: drafts still work, they are just not marked persistent */
  }
}

/**
 * @returns {boolean}  False when this device refused to keep drafts, so they last only until the page closes.
 */
export function isDurable() {
  load();
  return durable;
}

/**
 * @returns {string}  A new random entry id (22 URL-safe characters).
 */
export function newEntryId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * @param {string} id  An entry id.
 * @returns {Draft | undefined}
 */
export function getDraft(id) {
  return load().drafts[id];
}

/**
 * @returns {Draft[]}  Every draft, newest first.
 */
export function listDrafts() {
  return Object.values(load().drafts).sort((a, b) => b.savedAt - a.savedAt);
}

/**
 * Keep the words on this device. Called on every change, so it is cheap and synchronous.
 * @param {Omit<Draft, 'rev'|'savedAt'>} draft
 * @returns {Draft}  The stored draft.
 */
export function saveDraft(draft) {
  const doc = load();
  const old = doc.drafts[draft.id];
  const stored = { ...draft, rev: (old?.rev ?? 0) + 1, savedAt: Date.now() };
  doc.drafts[draft.id] = stored;
  persist();
  requestPersistence();
  return stored;
}

/**
 * @param {string} id  The entry id whose draft is no longer needed.
 * @returns {void}
 */
export function removeDraft(id) {
  delete load().drafts[id];
  persist();
}

/**
 * The newest new-entry draft still being typed (so a reload brings the words back). Words typed on a trip go back
 * to that trip's own box, and a story the person already saved is opened from My stories; neither fills a new page.
 * @returns {Draft | undefined}
 */
export function openNewDraft() {
  return listDrafts().find((d) => d.kind === 'new' && d.state === 'open' && !d.saved && !d.collection);
}

/**
 * Upload one pending draft.
 * @param {Draft} draft
 * @returns {Promise<SyncResult>}
 */
async function upload(draft) {
  let res = draft.kind === 'new'
    ? await createEntry({
      id: draft.id, text: draft.text, occurred_at: draft.date, language: draft.language,
      ...(draft.collection ? { collection_id: draft.collection } : {}),
      ...(draft.lat !== undefined && draft.lng !== undefined ? { lat: draft.lat, lng: draft.lng } : {}),
      ...(draft.notedAt ? { noted_at: draft.notedAt } : {}),
    })
    : await updateEntry(draft.id, { text: draft.text, occurred_at: draft.date });
  if (draft.kind === 'new' && res.ok && res.status === 200 && typeof res.data.text === 'string'
    && (res.data.text !== draft.text || res.data.occurred_at !== draft.date)) {
    // An earlier upload of this story had already arrived, and creating it again changes nothing: send the newer words
    // as a change, or they would be dropped here as "saved".
    res = await updateEntry(draft.id, { text: draft.text, occurred_at: draft.date });
  }
  if (res.ok) {
    const now = getDraft(draft.id);
    if (now && now.rev === draft.rev) removeDraft(draft.id);
    else if (now && now.kind === 'new') saveDraft({ ...now, kind: 'edit' }); // more words were typed meanwhile
    return 'saved';
  }
  if (res.status === 401) return 'signedout';
  if (res.status === 0 || res.status === 429 || res.status >= 500) return 'offline';
  const now = getDraft(draft.id);
  if (now && now.rev === draft.rev) {
    // Refused (bad input, not found, conflict): keep the words, flag them, stop retrying until the person saves again.
    load().drafts[draft.id] = { ...now, error: String(res.status) };
    persist();
  }
  return 'error';
}

/**
 * Upload every pending draft, one at a time, in the order they were saved. Calls queue up, so two never overlap.
 * Dispatches "tc:synced" on the window when anything reached the server.
 * @returns {Promise<Record<string, SyncResult>>}  The outcome per draft id.
 */
export function syncDrafts() {
  const run = /** @type {Promise<Record<string, SyncResult>>} */ ((queue ?? Promise.resolve()).then(async () => {
    /** @type {Record<string, SyncResult>} */
    const results = {};
    const waiting = listDrafts().filter((d) => d.state === 'pending' && !d.error).reverse();
    for (const draft of waiting) results[draft.id] = await upload(draft);
    if (Object.values(results).includes('saved')) window.dispatchEvent(new CustomEvent('tc:synced'));
    scheduleRetry(Object.values(results).includes('offline'));
    return results;
  }));
  queue = run.catch(() => {});
  return run;
}

/**
 * Try again later while uploads are failing for lack of a connection; back off up to five minutes.
 * @param {boolean} needed  True when some upload just failed to reach the server.
 * @returns {void}
 */
function scheduleRetry(needed) {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  if (!needed) {
    retryDelay = 15000;
    return;
  }
  retryTimer = setTimeout(() => { syncDrafts(); }, retryDelay);
  retryDelay = Math.min(retryDelay * 2, 300000);
}

/**
 * @returns {Draft[]}  Drafts that still hold typed words and have not reached the server (open, pending or refused).
 */
export function unsentDrafts() {
  return listDrafts().filter((d) => d.text.trim() !== '');
}

/**
 * Remove everything of the signed-in person from this device: the drafts, the schema marker and anything waiting
 * in memory. Call it after sign-out has succeeded, and only after the person has been told about unsent words.
 * Device preferences (language, text size) belong to the device, not the person, and stay.
 * @returns {Promise<void>}
 */
export async function clearPersonalData() {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  retryDelay = 15000;
  await (queue ?? Promise.resolve()); // an upload in flight finishes first, so it cannot write a draft back
  memory = { drafts: {} };
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(SCHEMA_KEY);
    localStorage.removeItem('tc.interview'); // the interview in progress (its id only; the sent words are on the server)
    localStorage.removeItem('tc.interviewDraft'); // words of an answer not yet sent
    localStorage.removeItem('tc.place'); // the choice to keep the place on trip notes (the next person starts with it off)
  } catch {
    /* storage blocked: nothing was written there, memory is already empty */
  }
  await clearPhotoQueue(); // photos waiting for a connection belong to the person who signed out
  memory = null; // the next read starts clean (and rewrites the schema marker only when something is saved)
}

/**
 * Start the store: migrate, then upload whatever is waiting now, when the connection returns and when the app is
 * opened again.
 * @returns {void}
 */
export function initStore() {
  load();
  syncDrafts();
  initPhotoQueue();
  window.addEventListener('online', () => { syncDrafts(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncDrafts(); });
}
