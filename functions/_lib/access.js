/**
 * The one access check. Every endpoint that is not public calls `canAccess` (or `accessibleProfiles`) and
 * answers 404, never 403, when it says no, so a person cannot learn which ids exist (docs/plan/data.md).
 * `scripts/guards/api_access.py` fails the build if an endpoint skips it.
 */
import { json } from './session.js';

/** @typedef {import('./db.js').Env} Env */
/** @typedef {import('./session.js').User} User */

/**
 * @typedef {Object} Profile
 * @property {string} id
 * @property {string} kind  'adult' or 'child'.
 * @property {string} name
 * @property {number | null} birth_year
 * @property {string} locale
 */

/**
 * May this user perform this action on this resource? Later slices add resource kinds here.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {'profile' | 'entry' | 'collection' | 'media' | 'interview'} kind  The resource kind.
 * @param {string} id  The resource id.
 * @param {'read' | 'write'} action  What the caller wants to do.
 * @returns {Promise<boolean>}  True only when allowed; unknown kinds and missing rows are false.
 */
export async function canAccess(env, user, kind, id, action) {
  if (!env.DB || typeof id !== 'string' || !id || (action !== 'read' && action !== 'write')) return false;
  if (kind === 'profile') {
    // A user reaches their own profiles, and the child profiles they own as parent.
    const row = await env.DB.prepare('SELECT 1 AS ok FROM profiles WHERE id = ? AND user_id = ?').bind(id, user.id).first();
    return Boolean(row);
  }
  // An entry or collection belongs to a profile, and the user reaches the profiles they own. A soft-deleted entry
  // is still reachable here so that Undo works; the callers that must hide it check deleted_at themselves.
  if (kind === 'entry') {
    const row = await env.DB.prepare('SELECT 1 AS ok FROM entries e JOIN profiles p ON p.id = e.profile_id WHERE e.id = ? AND p.user_id = ?').bind(id, user.id).first();
    return Boolean(row);
  }
  if (kind === 'collection') {
    const row = await env.DB.prepare('SELECT 1 AS ok FROM collections c JOIN profiles p ON p.id = c.profile_id WHERE c.id = ? AND p.user_id = ?').bind(id, user.id).first();
    return Boolean(row);
  }
  // A photo belongs to a story. A soft-deleted story keeps its photos reachable, so Undo still shows them.
  if (kind === 'media') {
    const row = await env.DB.prepare('SELECT 1 AS ok FROM media m JOIN entries e ON e.id = m.entry_id JOIN profiles p ON p.id = e.profile_id WHERE m.id = ? AND p.user_id = ?').bind(id, user.id).first();
    return Boolean(row);
  }
  // An interview belongs to a profile the user owns (slice 10).
  if (kind === 'interview') {
    const row = await env.DB.prepare('SELECT 1 AS ok FROM interviews i JOIN profiles p ON p.id = i.profile_id WHERE i.id = ? AND p.user_id = ?').bind(id, user.id).first();
    return Boolean(row);
  }
  return false;
}

/**
 * The profiles this user may read: their own adult profile first (the default for lists), then by creation.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @returns {Promise<Profile[]>}  Their profiles.
 */
export async function accessibleProfiles(env, user) {
  if (!env.DB) return [];
  const { results } = await env.DB
    .prepare("SELECT id, kind, name, birth_year, locale FROM profiles WHERE user_id = ? ORDER BY kind = 'adult' DESC, created_at, id")
    .bind(user.id)
    .all();
  return /** @type {Profile[]} */ (/** @type {unknown} */ (results));
}

/**
 * @returns {Response}  The 404 every denied or missing resource gets.
 */
export function notFound() {
  return json({ error: 'not_found' }, 404);
}
