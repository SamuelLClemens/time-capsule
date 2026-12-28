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
 * @property {string[]} [photos]  The ids of the story's photos, oldest first.
 * @property {string} collection_id
 * @property {number | null} lat  Present only when the person kept the place for this note.
 * @property {number | null} lng
 * @property {string | null} place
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
 * @typedef {{ ok: true, status: number, data: T } | { ok: false, status: number, data: null, error?: string }} ApiResult
 */

/** The account this page is showing. Every write names it, so a page left behind by a switch cannot write to another. */
let pageAccount = /** @type {string | null} */ (null);

/**
 * @param {string | null} id  The account this page now shows.
 * @returns {void}
 */
export function actAs(id) {
  pageAccount = id;
}

/**
 * Send one request. Status 0 means the server could not be reached.
 * @template T
 * @param {string} method  GET, POST, PATCH or DELETE.
 * @param {string} path  A path under /api/.
 * @param {unknown} [body]  Sent as JSON when given.
 * @param {string | null} [owner]  The account the content belongs to; the server refuses it under any other.
 * @returns {Promise<ApiResult<T>>}
 */
async function call(method, path, body, owner) {
  const as = owner || (method === 'GET' ? null : pageAccount);
  try {
    /** @type {RequestInit} */
    const init = { method, headers: { Accept: 'application/json' }, credentials: 'same-origin' };
    if (body !== undefined) {
      init.body = JSON.stringify(body);
      init.headers = { Accept: 'application/json', 'Content-Type': 'application/json' };
    }
    if (as) init.headers = { .../** @type {Record<string, string>} */ (init.headers), 'X-Account': as };
    const res = await fetch(path, init);
    if (!res.ok) {
      const failure = await res.json().catch(() => null);
      return { ok: false, status: res.status, data: null, error: failure && typeof failure.error === 'string' ? failure.error : undefined };
    }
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
 * @param {{ profile?: string, collection?: string, limit?: number, offset?: number }} [options]  `collection` limits the list to one collection (a trip).
 * @returns {Promise<ApiResult<{ entries: EntrySummary[] }>>}
 */
export function listEntries(options = {}) {
  const query = new URLSearchParams();
  if (options.profile) query.set('profile', options.profile);
  if (options.collection) query.set('collection', options.collection);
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
 * @param {{ id: string, text: string, occurred_at: string, language: string, profile_id?: string, collection_id?: string, lat?: number, lng?: number, noted_at?: number }} entry  lat and lng are sent only when the person turned the place on; noted_at (seconds) is when a note made offline was written.
 * @param {string | null} [owner]
 * @returns {Promise<ApiResult<Entry>>}
 */
export function createEntry(entry, owner) {
  return call('POST', '/api/entries', entry, owner);
}

/**
 * @param {string} id
 * @param {{ text?: string, occurred_at?: string }} changes
 * @param {string | null} [owner]
 * @returns {Promise<ApiResult<Entry>>}
 */
export function updateEntry(id, changes, owner) {
  return call('PATCH', entryPath(id), changes, owner);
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
 * Start a trip (or another collection). The id is chosen here, so sending it again changes nothing.
 * @param {{ id: string, title: string, type: 'trip' | 'journal' | 'custom', profile_id?: string }} collection
 * @returns {Promise<ApiResult<Collection>>}
 */
export function createCollection(collection) {
  return call('POST', '/api/collections', collection);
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
    const res = await fetch('/api/account/export', { method: 'POST', credentials: 'same-origin', headers: pageAccount ? { 'X-Account': pageAccount } : {} });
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
 * @param {string | null} [owner]
 * @returns {Promise<ApiResult<{ photo: Photo }>>}
 */
export async function uploadPhoto(photo, owner) {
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
    const res = await fetch('/api/media', { method: 'POST', body: form, credentials: 'same-origin', headers: owner || pageAccount ? { 'X-Account': String(owner || pageAccount) } : {} });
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

/**
 * @typedef {Object} Interview
 * @property {string} id
 * @property {string} level  'gentle', 'lead' or 'deep'.
 * @property {string} status  'open', 'done' or 'stopped'.
 */

/**
 * @typedef {Object} Turn
 * @property {string} id
 * @property {number} n
 * @property {'ai' | 'person'} role
 * @property {string} kind  'text', 'painful' or 'fallback' (a fixed question: the screen shows its own words).
 * @property {string} text
 */

/**
 * @typedef {(({ kind: 'question', text: string | null, fallback: number | null, move: string } | { kind: 'pause' } | { kind: 'help' } | { kind: 'saved' }) & { answerId: string | null })} TurnAnswer
 */

/**
 * Is the interviewer switched on? Needs sign-in; a signed-out visitor simply gets "no".
 * @returns {Promise<ApiResult<{ available: boolean }>>}
 */
export function interviewStatus() {
  return call('GET', '/api/interviews');
}

/**
 * Start an interview. The id is chosen here, so sending it again changes nothing.
 * @param {{ id: string, level: string, language: string, trigger: { kind: string, text: string } }} input
 * @returns {Promise<ApiResult<Interview>>}
 */
export function startInterview(input) {
  return call('POST', '/api/interviews', input);
}

/**
 * @param {string} id
 * @returns {Promise<ApiResult<{ interview: Interview, turns: Turn[] }>>}  The interview and its turns, for a reload.
 */
export function getInterview(id) {
  return call('GET', `/api/interviews/${encodeURIComponent(id)}`);
}

/**
 * Send an answer (or none, for the first question) and get the next step. `consent` is always true here: the screen
 * asks before the first call and never sends this without the person's yes.
 * @param {string} id
 * @param {{ answer?: string, answer_id?: string, action?: 'answer' | 'more' | 'next' | 'save' }} turn
 * @returns {Promise<ApiResult<TurnAnswer>>}
 */
export function sendTurn(id, turn) {
  return call('POST', `/api/interviews/${encodeURIComponent(id)}/turn`, { ...turn, consent: true });
}

/**
 * "Leave that out": delete one answer for good.
 * @param {string} id  The interview.
 * @param {string} turnId  The answer.
 * @returns {Promise<ApiResult<{ ok: boolean }>>}
 */
export function leaveOutTurn(id, turnId) {
  return call('POST', `/api/interviews/${encodeURIComponent(id)}/leave-out`, { turn_id: turnId });
}

/**
 * Finish the interview.
 * @param {string} id
 * @returns {Promise<ApiResult<{ text: string }>>}  The person's own answers, joined.
 */
export function endInterview(id) {
  return call('POST', `/api/interviews/${encodeURIComponent(id)}/end`, {});
}

/**
 * @typedef {{ kind: 'same' | 'add' | 'del', text: string }} DiffPiece
 * @typedef {(
 *   { kind: 'proposal', text: string, segments: DiffPiece[], base: number }
 *   | { kind: 'ask', question: string }
 *   | { kind: 'help' }
 *   | { kind: 'declined' }
 * )} Proposal
 */

/**
 * Ask the writer for a story from a saved story's words, or from an interview's answers (a short draft). Saves nothing:
 * the answer is a proposal. `consent` is always true: the screen sends this only after the person tapped the button.
 * @param {{ entry_id: string } | { interview_id: string }} source
 * @returns {Promise<ApiResult<Proposal>>}
 */
export function writeStory(source) {
  return call('POST', '/api/write', { ...source, consent: true });
}

/**
 * Ask for the change the person typed or said. Saves nothing: the answer is a proposal, a question, or a refusal.
 * @param {string} id  The story.
 * @param {string} request  The person's words.
 * @returns {Promise<ApiResult<Proposal>>}
 */
export function editStory(id, request) {
  return call('POST', '/api/edit', { entry_id: id, request, consent: true });
}

/**
 * The person's yes to a proposal: it becomes the newest version.
 * @param {string} id  The story.
 * @param {{ text: string, made_by: 'ai_draft' | 'ai_change', base: number }} proposal
 * @returns {Promise<ApiResult<Entry>>}
 */
export function keepChange(id, proposal) {
  return call('POST', `${entryPath(id)}/keep`, proposal);
}

/**
 * @typedef {{ id: string, kind: 'date' | 'name' | 'detail', question: string, choices: { label: string, changes: boolean }[], cites: { id: string, occurred_at: string }[], remaining: number }} Point
 */

/**
 * The next point to confirm for a story (one at a time). The server names only stories the person can read now.
 * @param {string} id  The story.
 * @returns {Promise<ApiResult<{ point: Point | null }>>}
 */
export function nextPoint(id) {
  return call('GET', `/api/suggestions?entry_id=${encodeURIComponent(id)}`);
}

/**
 * Ask the AI for points to confirm about a story. Saves nothing in the story. `consent` is always true: the screen sends this only after the person tapped the button.
 * @param {string} id  The story.
 * @returns {Promise<ApiResult<{ kind: 'points' | 'none' | 'declined' | 'help', count?: number }>>}
 */
export function askPoints(id) {
  return call('POST', '/api/suggestions', { entry_id: id, consent: true });
}

/**
 * The person's answer to one point: a tapped choice (its number) or 'skip'. Only a choice that changes the story makes a new version.
 * @param {string} pointId  The point.
 * @param {number | 'skip'} choice  The answer.
 * @returns {Promise<ApiResult<{ changed: boolean, text: string }>>}
 */
export function answerPoint(pointId, choice) {
  return call('POST', `/api/suggestions/${encodeURIComponent(pointId)}`, { choice });
}

/** @typedef {{ id: string, created_at: number, summary: string }} Note */

/**
 * The short notes of earlier interviews, newest first. Private to the person.
 * @returns {Promise<ApiResult<{ summaries: Note[] }>>}
 */
export function listNotes() {
  return call('GET', '/api/summaries');
}

/**
 * Make (or fetch) the note of a finished interview. `consent` is always true: the interview's start panel says that a short note is kept.
 * @param {string} id  The interview.
 * @returns {Promise<ApiResult<{ kind: 'saved' | 'exists' | 'deleted' | 'none' | 'declined', summary?: string }>>}
 */
export function makeNote(id) {
  return call('POST', `/api/interviews/${encodeURIComponent(id)}/summary`, { consent: true });
}

/**
 * Delete a note. It is never made again and the next interview does not use it.
 * @param {string} id  The interview.
 * @returns {Promise<ApiResult<{ ok: boolean }>>}
 */
export function deleteNote(id) {
  return call('DELETE', `/api/interviews/${encodeURIComponent(id)}/summary`);
}

/**
 * Undo a delete.
 * @param {string} id  The interview.
 * @param {string} summary  The note that was showing.
 * @returns {Promise<ApiResult<{ ok: boolean }>>}
 */
export function restoreNote(id, summary) {
  return call('PUT', `/api/interviews/${encodeURIComponent(id)}/summary`, { summary });
}
