/**
 * Collections, entries and entry versions (slice 7). Every function that takes an id asks `canAccess` first and
 * treats a missing, soft-deleted (where it matters) or foreign row the same way: `not_found`. Callers never run SQL.
 * Every save of different text adds a version (docs/plan/editing.md); the current text also sits in entries.text.
 */
import { b64url } from './crypto.js';
import { canAccess } from './access.js';
import { eraseEntryMedia } from './media_erase.js';

/** @typedef {import('./db.js').Env} Env */
/** @typedef {import('./session.js').User} User */

/**
 * @typedef {Object} Entry
 * @property {string} id
 * @property {string} profile_id
 * @property {string} collection_id
 * @property {string} kind
 * @property {string} occurred_at  A date: YYYY, YYYY-MM or YYYY-MM-DD.
 * @property {string} text
 * @property {string} language
 * @property {number | null} lat  Only when the person turned location on for this note (opt-in).
 * @property {number | null} lng
 * @property {string | null} place
 * @property {number} created_at
 * @property {number} updated_at
 * @property {number | null} deleted_at
 */

/**
 * @typedef {Object} Version
 * @property {number} n
 * @property {string} text
 * @property {string} made_by
 * @property {number} created_at
 */

/**
 * @typedef {Object} Collection
 * @property {string} id
 * @property {string} type
 * @property {string} title
 */

/** @typedef {{ ok: true, entry: Entry, created?: boolean } | { ok: false, error: 'not_found' | 'bad_input' | 'conflict' }} EntryResult */

export const MAX_TEXT = 20000;
const DEFAULT_TITLE = 'My story';

/**
 * @param {Env} env  The Functions environment.
 * @returns {D1Database}  The database (callers have checked that it is bound by asking canAccess first).
 */
function db(env) {
  return /** @type {D1Database} */ (env.DB);
}

/**
 * @returns {string}  A new random id.
 */
function newId() {
  return b64url(crypto.getRandomValues(new Uint8Array(16)));
}

/**
 * A date a person can give with as much detail as they know: a year, a year and month, or a full day.
 * @param {unknown} value  The candidate.
 * @returns {string | null}  The date when valid, else null.
 */
export function cleanDate(value) {
  if (typeof value !== 'string') return null;
  const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(value);
  if (!m) return null;
  const year = Number(m[1]);
  const month = m[2] ? Number(m[2]) : 1;
  const day = m[3] ? Number(m[3]) : 1;
  if (year < 1800 || year > new Date().getUTCFullYear() + 1 || month < 1 || month > 12) return null;
  const probe = new Date(Date.UTC(year, month - 1, day));
  return probe.getUTCMonth() === month - 1 && probe.getUTCDate() === day ? value : null;
}

/**
 * @param {unknown} value  The candidate entry text.
 * @returns {string | null}  The text when it is a non-empty string of at most MAX_TEXT characters, else null.
 */
export function cleanText(value) {
  return typeof value === 'string' && value.trim() !== '' && value.length <= MAX_TEXT ? value : null;
}

/**
 * @param {unknown} value  The candidate client-chosen id (lets a retry after a lost answer change nothing).
 * @returns {string | null}  The id when it is 16 to 64 URL-safe characters, else null.
 */
export function cleanId(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(value) ? value : null;
}

/**
 * A place a person chose to keep: both numbers or neither, rounded to about one metre.
 * @param {unknown} lat  The candidate latitude.
 * @param {unknown} lng  The candidate longitude.
 * @returns {{ lat: number, lng: number } | null | false}  The pair; null when both are absent; false when anything is wrong.
 */
export function cleanCoords(lat, lng) {
  if (lat == null && lng == null) return null;
  if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return false;
  return { lat: Math.round(lat * 1e5) / 1e5, lng: Math.round(lng * 1e5) / 1e5 };
}

/**
 * @param {unknown} value  The candidate place name.
 * @returns {string | null | false}  The trimmed name (at most 120 characters); null when absent or blank; false when not text or too long.
 */
export function cleanPlace(value) {
  if (value == null) return null;
  if (typeof value !== 'string' || value.length > 120) return false;
  return value.trim() === '' ? null : value.trim();
}

/**
 * The moment a note was made, when it was made on a device and uploaded later (a trip note taken offline).
 * Only a moment in the last 30 days and not in the future is believed; anything else is ignored.
 * @param {unknown} value  Seconds since 1970.
 * @param {number} now  Now, in seconds.
 * @returns {number | null}  The moment, or null to use now.
 */
export function cleanNotedAt(value, now) {
  return typeof value === 'number' && Number.isInteger(value) && value <= now + 300 && value >= now - 30 * 86400 ? Math.min(value, now) : null;
}

/**
 * A trip, a journal or a custom collection. The default "My story" is made by ensureDefaultCollection, never here.
 * Sending the same id again changes nothing (a retry after a lost answer).
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {{ id: string, profileId: string, type: 'trip' | 'journal' | 'custom', title: string }} input  Validated fields.
 * @returns {Promise<{ ok: true, collection: Collection, created: boolean } | { ok: false, error: 'not_found' | 'conflict' }>}  The collection, not_found (also for someone else's id), or conflict (own id, other profile or type).
 */
export async function createCollection(env, user, input) {
  const existing = await db(env).prepare('SELECT id, profile_id, type, title FROM collections WHERE id = ?').bind(input.id).first();
  if (existing) {
    if (!(await canAccess(env, user, 'collection', input.id, 'read'))) return { ok: false, error: 'not_found' };
    if (existing.profile_id !== input.profileId || existing.type !== input.type) return { ok: false, error: 'conflict' };
    return { ok: true, collection: { id: input.id, type: input.type, title: String(existing.title) }, created: false };
  }
  if (!(await canAccess(env, user, 'profile', input.profileId, 'write'))) return { ok: false, error: 'not_found' };
  await db(env).prepare('INSERT INTO collections (id, profile_id, type, title, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(input.id, input.profileId, input.type, input.title, Math.floor(Date.now() / 1000)).run();
  return { ok: true, collection: { id: input.id, type: input.type, title: input.title }, created: true };
}

/**
 * The profile's default "My story" collection; created the first time anyone asks.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} profileId  The profile.
 * @returns {Promise<Collection | null>}  The collection, or null when the profile is missing or not theirs.
 */
export async function ensureDefaultCollection(env, user, profileId) {
  if (!(await canAccess(env, user, 'profile', profileId, 'write'))) return null;
  // The unique index collections_default makes this safe when two devices ask at the same moment.
  await db(env).prepare("INSERT OR IGNORE INTO collections (id, profile_id, type, title, created_at) VALUES (?, ?, 'life_story', ?, ?)")
    .bind(newId(), profileId, DEFAULT_TITLE, Math.floor(Date.now() / 1000)).run();
  const row = await db(env).prepare("SELECT id, type, title FROM collections WHERE profile_id = ? AND type = 'life_story'").bind(profileId).first();
  return /** @type {Collection | null} */ (/** @type {unknown} */ (row));
}

/**
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} profileId  The profile.
 * @returns {Promise<Collection[] | null>}  Its collections (the default first), or null when not theirs.
 */
export async function listCollections(env, user, profileId) {
  if (!(await ensureDefaultCollection(env, user, profileId))) return null;
  const { results } = await db(env).prepare("SELECT id, type, title FROM collections WHERE profile_id = ? ORDER BY type = 'life_story' DESC, created_at, id").bind(profileId).all();
  return /** @type {Collection[]} */ (/** @type {unknown} */ (results));
}

/**
 * The timeline: a profile's live entries, newest event first. Each carries an excerpt, not the whole text, and the
 * ids of its photos (ids only; the files are read through the ownership-checked media route).
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} profileId  The profile.
 * @param {number} limit  At most this many (1 to 100).
 * @param {number} offset  Skip this many.
 * @param {string | null} [collectionId]  Only this collection's entries (it must belong to the same profile, else the list is empty).
 * @returns {Promise<(Omit<Entry, 'text'> & { excerpt: string, photos: string[] })[] | null>}  The entries, or null when the profile is not theirs.
 */
export async function listEntries(env, user, profileId, limit, offset, collectionId = null) {
  if (!(await canAccess(env, user, 'profile', profileId, 'read'))) return null;
  const { results } = await db(env).prepare(
    'SELECT id, profile_id, collection_id, kind, occurred_at, substr(text, 1, 300) AS excerpt, language, lat, lng, place, created_at, updated_at, deleted_at '
    + 'FROM entries WHERE profile_id = ?1 AND deleted_at IS NULL AND (?4 IS NULL OR collection_id = ?4) ORDER BY occurred_at DESC, created_at DESC, id DESC LIMIT ?2 OFFSET ?3',
  ).bind(profileId, limit, offset, collectionId).all();
  // One bound value (a JSON list) for any page size: D1 limits how many parameters a query may have. The ids come
  // from the rows above, so they are all this person's own stories.
  const { results: media } = await db(env).prepare(
    "SELECT id, entry_id FROM media WHERE kind = 'photo' AND entry_id IN (SELECT value FROM json_each(?)) ORDER BY created_at, id",
  ).bind(JSON.stringify(results.map((r) => r.id))).all();
  return /** @type {any} */ (results.map((r) => ({ ...r, photos: media.filter((m) => m.entry_id === r.id).map((m) => m.id) })));
}

/**
 * @param {Env} env  The Functions environment.
 * @param {string} id  The entry id (access already checked).
 * @returns {Promise<Entry | null>}  The row, including a soft-deleted one.
 */
async function loadEntry(env, id) {
  const row = await db(env).prepare('SELECT id, profile_id, collection_id, kind, occurred_at, text, language, lat, lng, place, created_at, updated_at, deleted_at FROM entries WHERE id = ?').bind(id).first();
  return /** @type {Entry | null} */ (/** @type {unknown} */ (row));
}

/**
 * One live entry. A soft-deleted one is missing here; only `undeleteEntry` reaches it.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} id  The entry id.
 * @returns {Promise<Entry | null>}  The entry, or null when missing, deleted or not theirs.
 */
export async function getEntry(env, user, id) {
  if (!(await canAccess(env, user, 'entry', id, 'read'))) return null;
  const entry = await loadEntry(env, id);
  return entry && entry.deleted_at === null ? entry : null;
}

/**
 * Create an entry and its first version, in one step. Sending the same id again changes nothing (a retry after a
 * lost answer), whether or not the entry has been changed since.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {{ id: string, profileId: string, collectionId: string | null, occurredAt: string, text: string, language: string, lat?: number | null, lng?: number | null, place?: string | null, notedAt?: number | null }} input  Validated fields; lat, lng and place are present only when the person turned location on.
 * @returns {Promise<EntryResult>}  The entry (created true when new), not_found (also when the id is someone else's), or conflict when the id is the caller's own but names another of their profiles.
 */
export async function createEntry(env, user, input) {
  if (await loadEntry(env, input.id)) {
    // An id that is someone else's answers exactly like a missing profile or entry (404), so nobody can learn that
    // the id exists. Only the owner can see "conflict": the id is theirs but names another profile of theirs.
    if (!(await canAccess(env, user, 'entry', input.id, 'read'))) return { ok: false, error: 'not_found' };
    const again = await loadEntry(env, input.id);
    return again && again.profile_id === input.profileId ? { ok: true, entry: again, created: false } : { ok: false, error: 'conflict' };
  }
  if (!(await canAccess(env, user, 'profile', input.profileId, 'write'))) return { ok: false, error: 'not_found' };
  let collectionId = input.collectionId;
  if (collectionId) {
    // The collection must be the user's and belong to this same profile.
    const owned = await canAccess(env, user, 'collection', collectionId, 'write');
    const row = owned ? await db(env).prepare('SELECT profile_id FROM collections WHERE id = ?').bind(collectionId).first() : null;
    if (!row || row.profile_id !== input.profileId) return { ok: false, error: 'not_found' };
  } else {
    collectionId = (await ensureDefaultCollection(env, user, input.profileId))?.id ?? null;
    if (!collectionId) return { ok: false, error: 'not_found' };
  }
  const now = Math.floor(Date.now() / 1000);
  const made = input.notedAt ?? now;
  await db(env).batch([
    db(env).prepare("INSERT INTO entries (id, profile_id, collection_id, kind, occurred_at, text, language, lat, lng, place, created_at, updated_at) VALUES (?, ?, ?, 'written', ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(input.id, input.profileId, collectionId, input.occurredAt, input.text, input.language, input.lat ?? null, input.lng ?? null, input.place ?? null, made, now),
    db(env).prepare("INSERT INTO entry_versions (id, entry_id, n, text, made_by, saved_by, created_at) VALUES (?, ?, 1, ?, 'person', ?, ?)")
      .bind(newId(), input.id, input.text, input.profileId, now),
  ]);
  const entry = await loadEntry(env, input.id);
  return entry ? { ok: true, entry, created: true } : { ok: false, error: 'not_found' };
}

/**
 * Change an entry's date and/or text. New text makes the next version; the same text makes none, so a retry is harmless.
 * The version number is chosen inside the insert, so two devices saving at once get two different numbers.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} id  The entry id.
 * @param {{ text?: string, occurredAt?: string }} changes  Validated fields; at least one.
 * @param {'person' | 'restore' | 'ai_draft' | 'ai_change' | 'suggestion'} [madeBy]  How the new version came about.
 * @returns {Promise<EntryResult>}  The entry after the change, or not_found.
 */
export async function updateEntry(env, user, id, changes, madeBy = 'person') {
  const entry = await getEntry(env, user, id);
  if (!entry) return { ok: false, error: 'not_found' };
  const text = changes.text !== undefined && changes.text !== entry.text ? changes.text : entry.text;
  const date = changes.occurredAt ?? entry.occurred_at;
  if (text === entry.text && date === entry.occurred_at) return { ok: true, entry };
  const now = Math.floor(Date.now() / 1000);
  /** @type {D1PreparedStatement[]} */
  const steps = [db(env).prepare('UPDATE entries SET text = ?, occurred_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL').bind(text, date, now, id)];
  if (text !== entry.text) {
    steps.push(db(env).prepare('INSERT INTO entry_versions (id, entry_id, n, text, made_by, saved_by, created_at) SELECT ?, ?, COALESCE(MAX(n), 0) + 1, ?, ?, ?, ? FROM entry_versions WHERE entry_id = ?')
      .bind(newId(), id, text, madeBy, entry.profile_id, now, id));
  }
  await db(env).batch(steps);
  const after = await loadEntry(env, id);
  return after ? { ok: true, entry: after } : { ok: false, error: 'not_found' };
}

/**
 * Soft-delete: the entry leaves the timeline but nothing is erased, so Undo works with no time limit.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} id  The entry id.
 * @returns {Promise<boolean>}  True when it was live and is now deleted.
 */
export async function deleteEntry(env, user, id) {
  if (!(await getEntry(env, user, id))) return false;
  await db(env).prepare('UPDATE entries SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL').bind(Math.floor(Date.now() / 1000), id).run();
  return true;
}

/**
 * Delete one story for good: the entry and every version are erased now (this is what "off the record" uses for
 * a finished story; an interview answer and its recording follow with the interview slice). Works only on a story
 * already deleted (soft delete), so one brought back with Undo is never erased. Nothing can be undone afterwards.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} id  The entry id.
 * @returns {Promise<'purged' | 'not_found' | 'not_deleted'>}  'not_found' when missing or not theirs.
 */
export async function purgeEntry(env, user, id) {
  if (!(await canAccess(env, user, 'entry', id, 'write'))) return 'not_found';
  const row = await db(env).prepare('SELECT deleted_at FROM entries WHERE id = ?').bind(id).first();
  if (!row) return 'not_found';
  if (row.deleted_at === null) return 'not_deleted';
  await eraseEntryMedia(env, id);
  await db(env).batch([
    db(env).prepare('DELETE FROM entry_versions WHERE entry_id = ? AND EXISTS (SELECT 1 FROM entries WHERE id = ? AND deleted_at IS NOT NULL)').bind(id, id),
    db(env).prepare('DELETE FROM entries WHERE id = ? AND deleted_at IS NOT NULL').bind(id),
  ]);
  return (await db(env).prepare('SELECT 1 AS n FROM entries WHERE id = ?').bind(id).first()) ? 'not_deleted' : 'purged';
}

/**
 * Undo a delete.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} id  The entry id.
 * @returns {Promise<EntryResult>}  The entry again on the timeline, or not_found.
 */
export async function undeleteEntry(env, user, id) {
  if (!(await canAccess(env, user, 'entry', id, 'write'))) return { ok: false, error: 'not_found' };
  await db(env).prepare('UPDATE entries SET deleted_at = NULL WHERE id = ?').bind(id).run();
  const entry = await loadEntry(env, id);
  return entry ? { ok: true, entry } : { ok: false, error: 'not_found' };
}

/**
 * Every version of a live entry, newest first.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} id  The entry id.
 * @returns {Promise<Version[] | null>}  The versions, or null when the entry is missing, deleted or not theirs.
 */
export async function listVersions(env, user, id) {
  if (!(await getEntry(env, user, id))) return null;
  const { results } = await db(env).prepare('SELECT n, text, made_by, created_at FROM entry_versions WHERE entry_id = ? ORDER BY n DESC').bind(id).all();
  return /** @type {Version[]} */ (/** @type {unknown} */ (results));
}

/**
 * Restore an old version: its text becomes the current text as a new version (nothing is overwritten).
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} id  The entry id.
 * @param {number} n  The version number to bring back.
 * @returns {Promise<EntryResult>}  The entry after the restore, or not_found.
 */
export async function restoreVersion(env, user, id, n) {
  if (!(await getEntry(env, user, id))) return { ok: false, error: 'not_found' };
  const row = await db(env).prepare('SELECT text FROM entry_versions WHERE entry_id = ? AND n = ?').bind(id, n).first();
  if (!row) return { ok: false, error: 'not_found' };
  return updateEntry(env, user, id, { text: String(row.text) }, 'restore');
}
