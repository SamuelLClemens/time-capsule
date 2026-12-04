/** Sessions: a random cookie token whose SHA-256 is stored; `requireUser()` is the first line of every endpoint. */
import { randomToken, sha256Hex } from './crypto.js';

/** @typedef {import('./db.js').Env} Env */

/**
 * @typedef {Object} User
 * @property {string} id
 * @property {string} email
 * @property {string} locale
 */

const SESSION_SECONDS = 60 * 60 * 24 * 30;

/**
 * @param {Request} request  The incoming request.
 * @returns {boolean}  True when the request came over HTTPS (so `__Host-` cookies work).
 */
function isSecure(request) {
  return new URL(request.url).protocol === 'https:';
}

/**
 * @param {Request} request  The incoming request.
 * @param {string} base  The cookie's base name.
 * @returns {string}  The cookie name for this transport.
 */
function cookieName(request, base) {
  return isSecure(request) ? `__Host-${base}` : base;
}

/**
 * @param {Request} request  The incoming request.
 * @param {string} base  The cookie's base name.
 * @returns {string | null}  The cookie value, or null.
 */
export function readCookie(request, base) {
  const name = cookieName(request, base);
  for (const part of (request.headers.get('Cookie') || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

/**
 * A Set-Cookie value: HttpOnly, SameSite=Lax (Lax so it arrives on the redirect back from the provider).
 * @param {Request} request  The incoming request.
 * @param {string} base  The cookie's base name.
 * @param {string} value  The value; an empty value with maxAge 0 clears it.
 * @param {number} maxAge  Lifetime in seconds.
 * @returns {string}  The header value.
 */
export function setCookie(request, base, value, maxAge) {
  const secure = isSecure(request) ? '; Secure' : '';
  return `${cookieName(request, base)}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

/**
 * Start a session for a user, and delete the sessions that have expired.
 * @param {Env} env  The Functions environment.
 * @param {Request} request  The incoming request.
 * @param {string} userId  The signed-in user.
 * @returns {Promise<string>}  The Set-Cookie header value.
 */
export async function createSession(env, request, userId) {
  const token = randomToken();
  const now = Math.floor(Date.now() / 1000);
  const db = /** @type {D1Database} */ (env.DB);
  // An expired session can no longer sign anyone in (getUser checks expires_at); remove those rows here.
  await db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now).run();
  await db
    .prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .bind(await sha256Hex(token), userId, now, now + SESSION_SECONDS)
    .run();
  return setCookie(request, 'session', token, SESSION_SECONDS);
}

/**
 * End the session named by the request's cookie.
 * @param {Env} env  The Functions environment.
 * @param {Request} request  The incoming request.
 * @returns {Promise<string>}  A Set-Cookie value that clears the cookie.
 */
export async function endSession(env, request) {
  const token = readCookie(request, 'session');
  if (token && env.DB) {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256Hex(token)).run();
  }
  return setCookie(request, 'session', '', 0);
}

/**
 * @param {Env} env  The Functions environment.
 * @param {Request} request  The incoming request.
 * @returns {Promise<User | null>}  The signed-in user, or null (no cookie, unknown token or expired).
 */
export async function getUser(env, request) {
  const token = readCookie(request, 'session');
  if (!token || !env.DB) return null;
  const row = await env.DB
    .prepare('SELECT u.id AS id, u.email AS email, u.locale AS locale FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?')
    .bind(await sha256Hex(token), Math.floor(Date.now() / 1000))
    .first();
  return row ? /** @type {User} */ (/** @type {unknown} */ (row)) : null;
}

/**
 * The first call of every endpoint that is not public. Usage: `const auth = await requireUser(...); if (auth instanceof Response) return auth;`
 * @param {Env} env  The Functions environment.
 * @param {Request} request  The incoming request.
 * @returns {Promise<User | Response>}  The user, or a 401 response.
 */
export async function requireUser(env, request) {
  const user = await getUser(env, request);
  return user || json({ error: 'signed_out' }, 401);
}

/**
 * Writes must come from our own pages: the Origin header has to match this site.
 * @param {Request} request  The incoming request.
 * @returns {Response | null}  A 403 response when the origin is wrong, else null.
 */
export function checkOrigin(request) {
  return request.headers.get('Origin') === new URL(request.url).origin ? null : json({ error: 'bad_origin' }, 403);
}

/**
 * @param {unknown} body  JSON-serialisable body.
 * @param {number} [status]  HTTP status.
 * @returns {Response}  A JSON response that is never cached.
 */
export function json(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}
