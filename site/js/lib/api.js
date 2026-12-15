/**
 * The one place the screens talk to the server about entries, versions and collections. Every call returns a
 * result object and never throws, so a lost connection is an ordinary answer (status 0), not a crash.
 * Writes send JSON; the browser adds the Origin header the server checks.
 */

/**
 * @typedef {Object} Entry
 * @property {string} id
 * @property {string} profile_id
 * @property {string} collection_id
 * @property {string} occurred_at  A date: YYYY, YYYY-MM or YYYY-MM-DD.
 * @property {string} text
 * @property {string} language
 * @property {number} created_at
 * @property {number} updated_at
 */

/**
 * @typedef {Object} EntrySummary
 * @property {string} id
 * @property {string} occurred_at
 * @property {string} excerpt  The first 300 characters of the text.
 * @property {number} created_at
 */

/**
 * @typedef {Object} Version
 * @property {number} n
 * @property {string} text
 * @property {string} made_by  'person' or 'restore'.
 * @property {number} created_at
 */

/**
 * @typedef {Object} Collection
 * @property {string} id
 * @property {string} type
 * @property {string} title
 */

/**
 * @typedef {Object} Profile
 * @property {string} id
 * @property {string} kind
 * @property {string} name
 */

/**
 * @template T
 * @typedef {{ ok: true, status: number, data: T } | { ok: false, status: number, data: null }} ApiResult
 */

/**
 * Send one request. Status 0 means the server could not be reached.
 * @template T
 * @param {string} method  GET, POST, PATCH or DELETE.
 * @param {string} path  A path under /api/.
 * @param {unknown} [body]  Sent as JSON when given.
 * @returns {Promise<ApiResult<T>>}
 */
async function call(method, path, body) {
  try {
    /** @type {RequestInit} */
    const init = { method, headers: { Accept: 'application/json' }, credentials: 'same-origin' };
    if (body !== undefined) {
      init.body = JSON.stringify(body);
      init.headers = { Accept: 'application/json', 'Content-Type': 'application/json' };
    }
    const res = await fetch(path, init);
    if (!res.ok) return { ok: false, status: res.status, data: null };
    return { ok: true, status: res.status, data: await res.json() };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

/**
 * @param {string} id  An entry id (URL-safe by construction; encoded anyway).
 * @returns {string}  The entry's path.
 */
function entryPath(id) {
  return `/api/entries/${encodeURIComponent(id)}`;
}

/**
 * Who is signed in and which profiles they may use.
 * @returns {Promise<ApiResult<{ user: { id: string, email: string, locale: string }, profiles: Profile[] }>>}
 */
export function getMe() {
  return call('GET', '/api/me');
}

/**
 * The timeline: entries newest event first, each with an excerpt.
 * @param {{ profile?: string, limit?: number, offset?: number }} [options]
 * @returns {Promise<ApiResult<{ entries: EntrySummary[] }>>}
 */
export function listEntries(options = {}) {
  const query = new URLSearchParams();
  if (options.profile) query.set('profile', options.profile);
  query.set('limit', String(options.limit ?? 50));
  query.set('offset', String(options.offset ?? 0));
  return call('GET', `/api/entries?${query}`);
}

/**
 * @param {string} id
 * @returns {Promise<ApiResult<Entry>>}
 */
export function getEntry(id) {
  return call('GET', entryPath(id));
}

/**
 * Create an entry. The id is chosen here, so sending it again after a lost answer changes nothing.
 * @param {{ id: string, text: string, occurred_at: string, language: string, profile_id?: string }} entry
 * @returns {Promise<ApiResult<Entry>>}
 */
export function createEntry(entry) {
  return call('POST', '/api/entries', entry);
}

/**
 * @param {string} id
 * @param {{ text?: string, occurred_at?: string }} changes
 * @returns {Promise<ApiResult<Entry>>}
 */
export function updateEntry(id, changes) {
  return call('PATCH', entryPath(id), changes);
}

/**
 * Delete (soft): the entry leaves the timeline and can be brought back with undeleteEntry.
 * @param {string} id
 * @returns {Promise<ApiResult<{ ok: boolean }>>}
 */
export function deleteEntry(id) {
  return call('DELETE', entryPath(id));
}

/**
 * @param {string} id
 * @returns {Promise<ApiResult<Entry>>}
 */
export function undeleteEntry(id) {
  return call('POST', `${entryPath(id)}/undelete`, {});
}

/**
 * @param {string} id
 * @returns {Promise<ApiResult<{ versions: Version[] }>>}  Newest first.
 */
export function listVersions(id) {
  return call('GET', `${entryPath(id)}/versions`);
}

/**
 * Bring an old version back as the newest version; nothing is overwritten.
 * @param {string} id
 * @param {number} n  The version number.
 * @returns {Promise<ApiResult<Entry>>}
 */
export function restoreVersion(id, n) {
  return call('POST', `${entryPath(id)}/versions`, { n });
}

/**
 * @param {string} [profile]  A profile id; the person's own when omitted.
 * @returns {Promise<ApiResult<{ collections: Collection[] }>>}  The default "My story" first.
 */
export function listCollections(profile) {
  return call('GET', `/api/collections${profile ? `?profile=${encodeURIComponent(profile)}` : ''}`);
}

/**
 * Delete one story for good, with all its versions. This cannot be undone.
 * @param {string} id
 * @returns {Promise<ApiResult<{ ok: boolean }>>}
 */
export function purgeEntry(id) {
  return call('POST', `${entryPath(id)}/purge`, {});
}

/**
 * Ask for everything stored for the signed-in person, as one zip file.
 * @returns {Promise<{ ok: true, blob: Blob } | { ok: false, status: number }>}  The file, or the status (0: offline).
 */
export async function exportAccount() {
  try {
    const res = await fetch('/api/account/export', { method: 'POST', credentials: 'same-origin' });
    return res.ok ? { ok: true, blob: await res.blob() } : { ok: false, status: res.status };
  } catch {
    return { ok: false, status: 0 };
  }
}

/**
 * Delete the account and all its data for good. This cannot be undone.
 * @returns {Promise<ApiResult<{ ok: boolean }>>}
 */
export function deleteAccount() {
  return call('POST', '/api/account/delete', { confirm: 'delete' });
}

/**
 * @typedef {Object} Photo
 * @property {string} id
 * @property {string} entry_id
 * @property {number} bytes
 * @property {number} width
 * @property {number} height
 * @property {string | null} taken_at  YYYY-MM-DD or null.
 * @property {number | null} lat  Only present when the person chose to keep the place.
 * @property {number | null} lng
 */

/**
 * The photos of one story, oldest first.
 * @param {string} entryId
 * @returns {Promise<ApiResult<{ photos: Photo[] }>>}
 */
export function listPhotos(entryId) {
  return call('GET', `/api/media?entry=${encodeURIComponent(entryId)}`);
}

/**
 * Upload one clean JPEG to a saved story. The photo id is chosen here, so sending it again changes nothing.
 * @param {{ id: string, entryId: string, blob: Blob, takenAt: string | null, place: { lat: number, lng: number } | null }} photo
 * @returns {Promise<ApiResult<{ photo: Photo }>>}
 */
export async function uploadPhoto(photo) {
  try {
    const form = new FormData();
    form.set('id', photo.id);
    form.set('entry_id', photo.entryId);
    if (photo.takenAt) form.set('taken_at', photo.takenAt);
    if (photo.place) {
      form.set('lat', photo.place.lat.toFixed(5));
      form.set('lng', photo.place.lng.toFixed(5));
    }
    form.set('file', photo.blob, 'photo.jpg');
    const res = await fetch('/api/media', { method: 'POST', body: form, credentials: 'same-origin' });
    if (!res.ok) return { ok: false, status: res.status, data: null };
    return { ok: true, status: res.status, data: await res.json() };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

/**
 * Remove one photo for good (its picture file is erased too).
 * @param {string} id
 * @returns {Promise<ApiResult<{ ok: boolean }>>}
 */
export function deletePhoto(id) {
  return call('DELETE', `/api/media/${encodeURIComponent(id)}`);
}
