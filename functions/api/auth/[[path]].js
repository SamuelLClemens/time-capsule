/**
 * Sign-in routes, all under /api/auth/: GET status, GET login, GET callback, POST logout, and POST test-login (localhost
 * only, behind a flag that is never set in Cloudflare). Public by design: they create the session that every
 * other endpoint requires. The email allowlist is enforced here, after the provider has verified the email.
 */
import { beginSignIn, completeSignIn, isAllowed, providerConfigured, upsertUser } from '../../_lib/auth.js';
import { rateLimit } from '../../_lib/ratelimit.js';
import { checkOrigin, createSession, endSession, json, readCookie, setCookie } from '../../_lib/session.js';

/** @typedef {import('../../_lib/db.js').Env} Env */

const ATTEMPT_COOKIE = 'attempt';

/**
 * @param {string} location  Where to go (always one of our own paths).
 * @param {string[]} cookies  Set-Cookie values to send.
 * @returns {Response}  A 302 response.
 */
function redirect(location, cookies = []) {
  const headers = new Headers({ Location: location, 'Cache-Control': 'no-store' });
  for (const c of cookies) headers.append('Set-Cookie', c);
  return new Response(null, { status: 302, headers });
}

/**
 * @param {string} code  A short error code the sign-in screen knows (never an email or a message).
 * @param {Request} request  The incoming request.
 * @returns {Response}  A redirect to the sign-in screen that clears the attempt cookie.
 */
function fail(code, request) {
  return redirect(`/#signin?error=${code}`, [setCookie(request, ATTEMPT_COOKIE, '', 0)]);
}

/**
 * Whether sign-in is switched on, so the sign-in screen promises nothing while it is off. Reveals nothing else.
 * @param {Env} env  The Functions environment.
 * @returns {Response}  JSON `{ available: boolean }`.
 */
function status(env) {
  return json({ available: Boolean(env.DB && providerConfigured(env)) });
}

/**
 * @param {Request} request  The incoming request.
 * @param {Env} env  The Functions environment.
 * @returns {Promise<Response>}  The login redirect to the provider.
 */
async function login(request, env) {
  if (!env.DB || !providerConfigured(env)) return fail('unavailable', request);
  try {
    const { url, browserToken } = await beginSignIn(env, new URL(request.url).origin);
    return redirect(url, [setCookie(request, ATTEMPT_COOKIE, browserToken, 600)]);
  } catch {
    return fail('unavailable', request);
  }
}

/**
 * @param {Request} request  The incoming request.
 * @param {Env} env  The Functions environment.
 * @returns {Promise<Response>}  A redirect home with a session, or to the sign-in screen with an error code.
 */
async function callback(request, env) {
  const url = new URL(request.url);
  if (!env.DB || !providerConfigured(env)) return fail('unavailable', request);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  if (url.searchParams.has('error') || !code || !state) return fail('failed', request);
  try {
    const identity = await completeSignIn(env, url.origin, code, state, readCookie(request, ATTEMPT_COOKIE));
    if (!isAllowed(env, identity.email)) return fail('not_allowed', request);
    const userId = await upsertUser(env, 'oidc', identity);
    return redirect('/#signin', [await createSession(env, request, userId), setCookie(request, ATTEMPT_COOKIE, '', 0)]);
  } catch {
    return fail('failed', request);
  }
}

/**
 * Local test sign-in: the same allowlist and the same session, no provider. Answers 404 anywhere else.
 * @param {Request} request  The incoming request.
 * @param {Env} env  The Functions environment.
 * @returns {Promise<Response>}  JSON `{ ok: true }` with a session cookie, or an error.
 */
async function testLogin(request, env) {
  const host = new URL(request.url).hostname;
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(host);
  if (!env.DB || env.DEV_TEST_SIGNIN !== '1' || !local) return json({ error: 'not_found' }, 404);
  const bad = checkOrigin(request);
  if (bad) return bad;
  const body = /** @type {{ email?: unknown }} */ (await request.json().catch(() => ({})));
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!email || !isAllowed(env, email)) return json({ error: 'not_allowed' }, 403);
  const userId = await upsertUser(env, 'test', { sub: email, email, name: '' });
  const res = json({ ok: true });
  res.headers.append('Set-Cookie', await createSession(env, request, userId));
  return res;
}

/**
 * @param {Request} request  The incoming request.
 * @param {Env} env  The Functions environment.
 * @returns {Promise<Response>}  JSON `{ ok: true }` and a cookie that clears the session.
 */
async function logout(request, env) {
  const bad = checkOrigin(request);
  if (bad) return bad;
  const res = json({ ok: true });
  res.headers.append('Set-Cookie', await endSession(env, request));
  return res;
}

/**
 * @param {{ request: Request, env: Env, params: { path?: string | string[] } }} context  The Pages Functions context.
 * @returns {Promise<Response>}  The response for the named route; 404 for any other.
 */
export async function onRequest({ request, env, params }) {
  const route = [params.path].flat().join('/');
  const method = request.method;
  if (['login', 'callback', 'logout'].includes(route)) {
    const limited = await rateLimit(env, request, 'auth');
    if (limited) return limited;
  }
  if (route === 'status' && method === 'GET') return status(env);
  if (route === 'login' && method === 'GET') return login(request, env);
  if (route === 'callback' && method === 'GET') return callback(request, env);
  if (route === 'logout' && method === 'POST') return logout(request, env);
  if (route === 'test-login' && method === 'POST') return testLogin(request, env);
  return json({ error: 'not_found' }, 404);
}
