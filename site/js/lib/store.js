/**
 * The local store. What a person types is saved here first, on this device, and uploaded after; an upload that
 * fails is retried, so words are never lost to a lost connection, a reload or an update.
 *
 * Storage is written only when there is something to keep; sign-out removes this account's part (clearPersonalData).
 * Every draft belongs to the account that was signed in when it was begun, or to nobody (written signed out). It is
 * uploaded and shown only to that account; a draft of nobody is uploaded only after the person says yes.
 * Storage holds one JSON document under "tc.drafts" and its schema version under "tc.schema". A new version of
 * the shape adds a function to MIGRATIONS (additive: never drop what a person typed). Storage can throw
 * (private mode, a full disk); then drafts live in memory for this visit and `isDurable()` says so.
 */
import { accountId, checkAccount, forgetAccount, isStale, lastAccountId, writerId } from './account.js';
import { createEntry, getEntry, updateEntry } from './api.js';
import { clearPhotoQueue, initPhotoQueue } from './photo-queue.js';

/**
 * @typedef {Object} Draft
 * @property {string} id  The entry id (chosen here for a new entry, so a retry is harmless).
 * @property {'new'|'edit'} kind  'new' is not on the server yet; 'edit' changes an entry that is.
 * @property {string} text
 * @property {string} date  YYYY, YYYY-MM or YYYY-MM-DD.
 * @property {string} language
 * @property {string} [dateGuess]  Today's date, while month and day of a new story are only that default. Never uploaded.
 * @property {string} [collection]  A trip (or other collection) the note belongs to; the default collection when absent.
 * @property {number} [lat]  The place, only when the person turned it on for a trip note.
 * @property {number} [lng]
 * @property {number} [notedAt]  Seconds since 1970 when the note was made, so a note made offline keeps its time.
 * @property {'open'|'pending'} state  'open' is still being typed; 'pending' waits for upload.
 * @property {boolean} [saved]  The person has pressed Save on it, so it has its own place in My stories and never
 *   comes back into a new page, even while later words are still being typed.
 * @property {string} [error]  Set when the server refused this draft; it is kept, never discarded.
 * @property {string} [promised]  The words Save said would go online, set while the draft is 'open' only because the
 *   date or the box on screen cannot be used. settleDrafts() lets it wait again once no screen holds it.
 * @property {number} rev  Counts changes, so an upload never removes words typed after it began.
 * @property {number} savedAt  Milliseconds since 1970.
 * @property {string | null} [owner]  The account's id; null or absent for words written signed out.
 * @property {string[]} [declined]  Accounts that answered "Not now" to adding these words.
 */

/** @typedef {'saved'|'offline'|'signedout'|'error'|'held'} SyncResult  'held' waits for the person's yes. */

const KEY = 'tc.drafts';
const SCHEMA_KEY = 'tc.schema';
/** Device-level marker (not personal data, survives sign-out): the browser was already asked to keep our storage. */
const PERSIST_KEY = 'tc.persistAsked';

/** One function per schema version; each takes the stored document of the version before and returns the next. */
const MIGRATIONS = [
  /** @param {any} doc  Version 0 (nothing stored) becomes version 1: a map of drafts by entry id. */
  (doc) => (doc && typeof doc === 'object' && doc.drafts ? doc : { drafts: {} }),
  /** @param {any} doc  Version 1 becomes version 2: every draft names its owner; earlier ones have none. */
  (doc) => {
    for (const d of Object.values(doc.drafts)) if (!('owner' in /** @type {any} */ (d))) /** @type {any} */ (d).owner = null;
    return doc;
  },
];
const SCHEMA_VERSION = MIGRATIONS.length;

/** @type {{ drafts: Record<string, Draft> } | null} */
let memory = null;
/** The stored text `memory` was read from or written as; another tab's change makes storage differ from it. */
let seen = /** @type {string | null} */ (null);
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
  /** @type {any} */
  let doc = null;
  let version = 0;
  let stored = false;
  try {
    const raw = localStorage.getItem(KEY);
    if (memory && raw === seen) return memory;
    version = Number(localStorage.getItem(SCHEMA_KEY)) || 0;
    seen = raw;
    doc = raw ? JSON.parse(raw) : null;
    stored = raw !== null;
  } catch {
    durable = false;
    if (memory) return memory;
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
    const text = JSON.stringify(memory);
    localStorage.setItem(KEY, text);
    seen = text;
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
function requestPersistence() {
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

/** @returns {Draft[]}  Every draft on the device, whoever's, newest first. Never for showing. */
function allDrafts() {
  return Object.values(load().drafts).sort((a, b) => b.savedAt - a.savedAt);
}

/**
 * @param {Draft} d
 * @returns {boolean}  True when the person here may see it: their own, or words that belong to nobody.
 */
function visible(d) {
  // An ownerless change to a story (from an earlier version) stays hidden until syncDrafts() finds whose it is.
  return d.owner ? d.owner === accountId() : d.kind !== 'edit';
}

/**
 * @param {string} id  An entry id.
 * @returns {Draft | undefined}  The draft, unless it is another account's.
 */
export function getDraft(id) {
  const d = load().drafts[id];
  return d && visible(d) ? d : undefined;
}

/**
 * The server has just given this story to the person here, so an unsent change from an earlier version is theirs.
 * @param {string} id  An entry id.
 * @returns {Draft | undefined}  That change, owned by this person.
 */
export function adoptDraft(id) {
  const d = load().drafts[id];
  const owner = lastAccountId();
  // syncDrafts() may have found the owner while the story was loading: it is still this person's change.
  if (!d || d.kind !== 'edit' || !owner || (d.owner && d.owner !== owner)) return undefined;
  if (!d.owner) {
    d.owner = owner;
    persist();
  }
  return d;
}

/**
 * For a screen that already has this story open: its draft, also when the session ended meanwhile.
 * @param {string} id  An entry id.
 * @returns {Draft | undefined}
 */
export function heldDraft(id) {
  return load().drafts[id];
}

/**
 * @returns {Draft[]}  Every draft the person here may see, newest first.
 */
export function listDrafts() {
  return allDrafts().filter(visible);
}

/**
 * Keep the words on this device. Called on every change, so it is cheap and synchronous.
 * @param {Omit<Draft, 'rev'|'savedAt'|'owner'|'declined'>} draft  The owner is set when a draft begins and then kept.
 * @returns {Draft}  The stored draft.
 */
export function saveDraft(draft) {
  const doc = load();
  const old = doc.drafts[draft.id];
  const owner = old?.owner || (draft.kind === 'edit' ? lastAccountId() : old ? null : writerId());
  const stored = { ...draft, owner, ...(old?.declined ? { declined: old.declined } : {}), rev: (old?.rev ?? 0) + 1, savedAt: Date.now() };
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

/** @returns {Draft[]}  Words that belong to nobody, to be offered to the signed-in person. */
export function ownerlessDrafts() {
  return allDrafts().filter((d) => !d.owner && d.kind !== 'edit' && d.text.trim() !== '');
}

/**
 * The person's yes: these words become this account's and are uploaded.
 * @param {string[]} ids  Entry ids.
 * @param {string} owner  The account the person was shown.
 * @returns {Promise<Record<string, SyncResult>>}
 */
export function claimDrafts(ids, owner) {
  const doc = load();
  for (const id of ids) {
    const d = doc.drafts[id];
    if (!d || d.owner) continue;
    delete d.error;
    delete d.declined;
    doc.drafts[id] = { ...d, owner, state: 'pending', saved: true };
  }
  persist();
  return syncDrafts();
}

/**
 * "Not now": the words stay on this device, and Home does not ask this account again.
 * @param {string[]} ids  Entry ids.
 * @param {string} account
 * @returns {void}
 */
export function declineDrafts(ids, account) {
  const doc = load();
  for (const id of ids) {
    const d = doc.drafts[id];
    if (d && !d.owner) d.declined = [...new Set([...(d.declined ?? []), account])];
  }
  persist();
}

/** @returns {boolean}  True when nobody is signed in and words here wait for an account. */
export function hasHiddenWords() {
  return !accountId() && allDrafts().some((d) => d.owner && d.text.trim() !== '');
}

/** @returns {boolean}  True when some words here belong to an account. */
export function hasOwnedDrafts() {
  return allDrafts().some((d) => !!d.owner);
}

/**
 * The newest new-entry draft still being typed (so a reload brings the words back). Words typed on a trip go back
 * to that trip's own box, and a story the person already saved is opened from My stories; neither fills a new page.
 * @returns {Draft | undefined}
 */
export function openNewDraft() {
  // Signed in, only the person's own words fill a new page; signed out, only words of nobody.
  return allDrafts().find((d) => (d.owner ?? null) === accountId() && d.kind === 'new' && d.state === 'open' && !d.saved && !d.collection);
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
    }, draft.owner)
    : await updateEntry(draft.id, { text: draft.text, occurred_at: draft.date }, draft.owner);
  if (draft.kind === 'new' && res.ok && res.status === 200 && typeof res.data.text === 'string'
    && (res.data.text !== draft.text || res.data.occurred_at !== draft.date)) {
    // An earlier upload of this story had already arrived, and creating it again changes nothing: send the newer words
    // as a change, or they would be dropped here as "saved".
    res = await updateEntry(draft.id, { text: draft.text, occurred_at: draft.date }, draft.owner);
  }
  if (res.ok) {
    const now = heldDraft(draft.id);
    if (now && now.rev === draft.rev) removeDraft(draft.id);
    else if (now && now.kind === 'new') saveDraft({ ...now, kind: 'edit' }); // more words were typed meanwhile
    return 'saved';
  }
  if (res.status === 401) return 'signedout';
  if (res.status === 0 || res.status === 429 || res.status >= 500) return 'offline';
  const now = heldDraft(draft.id);
  if (now && now.rev === draft.rev) {
    // Refused (bad input, not found, conflict): keep the words, flag them, stop retrying until the person saves again.
    load().drafts[draft.id] = { ...now, error: String(res.status) };
    persist();
  }
  return 'error';
}

/**
 * An ownerless change to a story belongs to whoever can open that story. Only the owner can (functions/_lib/access.js);
 * if stories are ever shared, compare the story's owner here instead.
 * @returns {Promise<void>}
 */
async function adoptEdits() {
  for (const { id } of allDrafts().filter((d) => !d.owner && d.kind === 'edit')) {
    const who = await checkAccount();
    if (who.status !== 'in' || !(await getEntry(id)).ok) continue;
    const d = load().drafts[id];
    if (d && !d.owner) d.owner = who.id;
    persist();
  }
}

/**
 * Upload every pending draft, one at a time, in the order they were saved. Calls queue up, so two never overlap.
 * Dispatches "tc:synced" on the window when anything reached the server or was refused and flagged; its detail is
 * the outcome per draft id.
 * @returns {Promise<Record<string, SyncResult>>}  The outcome per draft id.
 */
export function syncDrafts() {
  const run = /** @type {Promise<Record<string, SyncResult>>} */ ((queue ?? Promise.resolve()).then(async () => {
    /** @type {Record<string, SyncResult>} */
    const results = {};
    await adoptEdits();
    const waiting = allDrafts().filter((d) => d.state === 'pending' && !d.error).reverse();
    for (const { id } of waiting) {
      // Asked before every upload: the account may have changed since the words were written.
      const who = await checkAccount();
      const draft = heldDraft(id);
      if (!draft) continue;
      if (who.status !== 'in') results[id] = who.status === 'out' ? 'signedout' : 'offline';
      else results[id] = draft.owner === who.id ? await upload(draft) : 'held';
    }
    const told = Object.entries(results).some(([id, r]) => r === 'saved' || (r === 'error' && !!heldDraft(id)?.error));
    if (told) window.dispatchEvent(new CustomEvent('tc:synced', { detail: results }));
    // Words typed while their story was being uploaded (also a refused upload) still wait: send them too.
    const more = waiting.some(({ id }) => (results[id] === 'saved' || results[id] === 'error') && heldDraft(id)?.state === 'pending' && !heldDraft(id)?.error);
    const offline = Object.values(results).includes('offline');
    if (!offline) retryDelay = 15000; // the connection works: waiting words need no longer pause
    scheduleRetry(more || offline);
    return results;
  }));
  queue = run.catch(() => {});
  return run;
}

/**
 * No screen holds these back any more: words that Save promised to send wait again, with the last usable date the
 * draft holds. An emptied box never sends nothing: the words of that Save go instead.
 * @param {string} [id]  One draft; every draft when absent (the app has just started).
 * @returns {boolean}  True when some draft waits again.
 */
export function settleDrafts(id) {
  let any = false;
  for (const d of allDrafts()) {
    if ((id && d.id !== id) || !d.promised || d.state !== 'open' || d.error) continue;
    if (!d.text.trim()) d.text = d.promised;
    d.state = 'pending';
    d.rev += 1;
    delete d.promised;
    any = true;
  }
  if (any) persist();
  return any;
}

/**
 * Make sure waiting words get another try, when none is due. For words that start to wait again without a Save.
 * @returns {void}
 */
export function retryLater() {
  // After any run under way: a run ends by setting or clearing the timer itself.
  (queue ?? Promise.resolve()).then(() => { if (!retryTimer) scheduleRetry(true); });
}

/**
 * Try again later while uploads are failing for lack of a connection, or words still wait; back off up to five minutes.
 * @param {boolean} needed  True when some upload just failed to reach the server, or newer words wait.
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
 * @returns {Draft[]}  Drafts the person here may see that hold typed words and have not reached the server.
 */
export function unsentDrafts() {
  return listDrafts().filter((d) => d.text.trim() !== '');
}

/**
 * @returns {Draft[]}  Exactly the words that signing out would remove (also when the session has just ended).
 */
export function ownUnsentDrafts() {
  const own = lastAccountId();
  return allDrafts().filter((d) => own && d.owner === own && d.text.trim() !== '');
}

/**
 * Remove everything of the signed-in person from this device: their drafts, photos and markers. Words of another
 * account, and words of nobody, stay. Call it after sign-out has succeeded, and only after the person has been told
 * about unsent words. Device preferences (language, text size) belong to the device, not the person, and stay.
 * @returns {Promise<void>}
 */
export async function clearPersonalData() {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  retryDelay = 15000;
  const gone = lastAccountId();
  const other = isStale();
  await (queue ?? Promise.resolve()); // an upload in flight finishes first, so it cannot write a draft back
  const doc = load();
  for (const d of Object.values(doc.drafts)) if (gone && d.owner === gone) delete doc.drafts[d.id];
  const left = Object.keys(doc.drafts).length > 0;
  if (left) persist();
  try {
    if (!left) {
      localStorage.removeItem(KEY);
      localStorage.removeItem(SCHEMA_KEY);
    }
    if (other) { // another account is here now: only this one's parked interview goes
      localStorage.removeItem(`tc.interview.${gone}`);
      localStorage.removeItem(`tc.interviewDraft.${gone}`);
    } else {
      localStorage.removeItem('tc.interview'); // the interview in progress (its id only; the sent words are on the server)
      localStorage.removeItem('tc.interviewDraft'); // words of an answer not yet sent
      localStorage.removeItem('tc.place'); // the choice to keep the place on trip notes (the next person starts with it off)
    }
  } catch {
    /* storage blocked: nothing was written there */
  }
  if (gone) await clearPhotoQueue(gone); // only this account's waiting photos
  if (!other) forgetAccount();
  if (!left) memory = null; // the next read starts clean (and rewrites the schema marker only when something is saved)
}

/**
 * Start the store: migrate, then upload whatever is waiting now, when the connection returns and when the app is
 * opened again.
 * @returns {void}
 */
export function initStore() {
  load();
  settleDrafts(); // closed or reloaded while a date or box was unusable
  syncDrafts();
  initPhotoQueue();
  window.addEventListener('online', () => { syncDrafts(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkAccount(); syncDrafts(); } });
}
