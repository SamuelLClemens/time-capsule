/** Profile data. Each function that takes an id asks `canAccess` first; callers never run SQL themselves. */
import { b64url } from './crypto.js';
import { canAccess } from './access.js';

/** @typedef {import('./db.js').Env} Env */
/** @typedef {import('./session.js').User} User */
/** @typedef {import('./access.js').Profile} Profile */

const MAX_PROFILES = 12;

/**
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} id  The profile id.
 * @returns {Promise<Profile | null>}  The profile, or null when missing or not theirs.
 */
export async function getProfile(env, user, id) {
  if (!(await canAccess(env, user, 'profile', id, 'read'))) return null;
  const row = await /** @type {D1Database} */ (env.DB).prepare('SELECT id, kind, name, birth_year, locale FROM profiles WHERE id = ?').bind(id).first();
  return /** @type {Profile | null} */ (/** @type {unknown} */ (row));
}

/**
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} id  The profile id.
 * @param {string} name  The new name, 1 to 100 characters after trimming.
 * @returns {Promise<Profile | null>}  The updated profile, or null when missing or not theirs.
 */
export async function renameProfile(env, user, id, name) {
  if (!(await canAccess(env, user, 'profile', id, 'write'))) return null;
  await /** @type {D1Database} */ (env.DB).prepare('UPDATE profiles SET name = ? WHERE id = ?').bind(name, id).run();
  return getProfile(env, user, id);
}

/**
 * Add a child profile owned by the user (a parent owns child profiles).
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} name  The child's name.
 * @param {number | null} birthYear  Year of birth, or null.
 * @returns {Promise<Profile | null>}  The new profile, or null at the limit.
 */
export async function addChildProfile(env, user, name, birthYear) {
  const db = /** @type {D1Database} */ (env.DB);
  const count = await db.prepare('SELECT COUNT(*) AS n FROM profiles WHERE user_id = ?').bind(user.id).first();
  if (Number(count?.n) >= MAX_PROFILES) return null;
  const id = b64url(crypto.getRandomValues(new Uint8Array(16)));
  await db.prepare("INSERT INTO profiles (id, user_id, kind, name, birth_year, locale, created_at) VALUES (?, ?, 'child', ?, ?, ?, ?)")
    .bind(id, user.id, name, birthYear, user.locale, Math.floor(Date.now() / 1000)).run();
  return getProfile(env, user, id);
}
