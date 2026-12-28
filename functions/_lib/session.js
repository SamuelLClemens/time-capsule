/** Sessions: a random cookie token whose SHA-256 is stored; `requireUser()` is the first line of every endpoint. */
import { isAllowed } from './auth.js';
import { randomToken, sha256Hex } from './crypto.js';

/** @typedef {import('./db.js').Env} Env */

/**
 * @typedef {Object} User
 * @property {string} id
 * @property {string} email
 * @property {string} locale
 */

/** A session ends after this long without a request (idle limit): 7 days. */
export const IDLE_SECONDS = 60 * 60 * 24 * 7;
/** A session ends this long after sign-in whatever the activity (absolute limit): 30 days. Rotation does not extend it. */
export const ABSOLUTE_SECONDS = 60 * 60 * 24 * 30;
/** The idle clock is moved forward at most this often, so a busy page does not write on every request. */
const REFRESH_AFTER_SECONDS = 60 * 60;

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
 * Start a session for a user. Any session the request already carries is ended first, so a cookie that existed
 * before sign-in never survives it (rotation); expired rows are removed here too. The token is always new and
 * server-made, so a token planted in the browser beforehand cannot become the signed-in session.
 * @param {Env} env  The Functions environment.
 * @param {Request} request  The incoming request.
 * @param {string} userId  The signed-in user.
 * @param {number} [startedAt]  Keep this sign-in time (only `rotateSession` passes it, so rotation cannot extend the absolute limit).
 * @returns {Promise<string>}  The Set-Cookie header value.
 */
export async function createSession(env, request, userId, startedAt) {
  const token = randomToken();
  const now = Math.floor(Date.now() / 1000);
  const created = startedAt ?? now;
  const db = /** @type {D1Database} */ (env.DB);
  const old = readCookie(request, 'session');
  /** @type {D1PreparedStatement[]} */
  const steps = [db.prepare('DELETE FROM sessions WHERE expires_at <= ? OR created_at <= ?').bind(now, now - ABSOLUTE_SECONDS)];
  if (old) steps.push(db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256Hex(old)));
  steps.push(
    db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
      .bind(await sha256Hex(token), userId, created, Math.min(now + IDLE_SECONDS, created + ABSOLUTE_SECONDS)),
  );
  await db.batch(steps);
  // The browser may keep the cookie up to the absolute limit; the server alone decides when the session is over.
  return setCookie(request, 'session', token, ABSOLUTE_SECONDS);
}

/**
 * Replace the caller's session with a new token after a change of privilege (a role, a permission or a helper
 * is granted or withdrawn). The old token stops working at once; the sign-in time is kept, so the 30-day limit
 * still counts from the real sign-in. Call it in the same request as the change, and send the cookie back.
 * @param {Env} env  The Functions environment.
 * @param {Request} request  The incoming request (must carry the session being replaced).
 * @param {User} user  The signed-in user.
 * @returns {Promise<string | null>}  The new Set-Cookie value, or null when the request has no live session.
 */
export async function rotateSession(env, request, user) {
  const token = readCookie(request, 'session');
  if (!token || !env.DB) return null;
  const row = await env.DB.prepare('SELECT created_at FROM sessions WHERE token_hash = ? AND user_id = ?').bind(await sha256Hex(token), user.id).first();
  if (!row) return null;
  return createSession(env, request, user.id, Number(row.created_at));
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
 * @returns {Promise<User | null>}  The signed-in user, or null (no cookie, unknown token, expired, or no longer allowed).
 */
export async function getUser(env, request) {
  const token = readCookie(request, 'session');
  if (!token || !env.DB) return null;
  const hash = await sha256Hex(token);
  const now = Math.floor(Date.now() / 1000);
  // Valid only inside both limits: not idle for IDLE_SECONDS (expires_at) and not older than ABSOLUTE_SECONDS.
  const row = await env.DB
    .prepare('SELECT u.id AS id, u.email AS email, u.locale AS locale, s.created_at AS created_at, s.expires_at AS expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ? AND s.created_at > ?')
    .bind(hash, now, now - ABSOLUTE_SECONDS)
    .first();
  if (!row) return null;
  // The allowlist is asked on every request, so removing an address signs it out everywhere.
  if (!isAllowed(env, String(row.email))) {
    await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(String(row.id)).run();
    return null;
  }
  if (Number(row.expires_at) - now < IDLE_SECONDS - REFRESH_AFTER_SECONDS) {
    // Activity moves the idle limit forward, never past the absolute one.
    await env.DB.prepare('UPDATE sessions SET expires_at = ? WHERE token_hash = ?').bind(Math.min(now + IDLE_SECONDS, Number(row.created_at) + ABSOLUTE_SECONDS), hash).run();
  }
  return { id: String(row.id), email: String(row.email), locale: String(row.locale) };
}

/**
 * The first call of every endpoint that is not public. Usage: `const auth = await requireUser(...); if (auth instanceof Response) return auth;`
 * @param {Env} env  The Functions environment.
 * @param {Request} request  The incoming request.
 * @returns {Promise<User | Response>}  The user, or a 401 response.
 * A page that sends words kept on the device names their owner in X-Account. When another account is signed in
 * by then (a second tab), the request is refused, so the words never reach it.
 */
export async function requireUser(env, request) {
  const user = await getUser(env, request);
  if (!user) return json({ error: 'signed_out' }, 401);
  const expected = request.headers.get('X-Account');
  return expected && expected !== user.id ? json({ error: 'wrong_account' }, 401) : user;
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
