/** OpenID Connect sign-in (authorization code with PKCE) against any standard provider, with no vendor SDK. */
import { b64url, fromB64url, randomToken, sha256B64url, sha256Hex } from './crypto.js';

/** @typedef {import('./db.js').Env} Env */

/**
 * @typedef {Object} Discovery
 * @property {string} issuer
 * @property {string} authorization_endpoint
 * @property {string} token_endpoint
 * @property {string} jwks_uri
 */

/**
 * @typedef {Object} Identity
 * @property {string} sub  The provider's id for the person.
 * @property {string} email  Verified email, lowercase.
 * @property {string} name  Display name, possibly empty.
 */

const ATTEMPT_SECONDS = 600;
/** @type {{ at: number, issuer: string, discovery: Discovery } | null} */
let discoveryCache = null;
/** @type {{ at: number, uri: string, keys: JsonWebKey[] & { kid?: string }[] } | null} */
let jwksCache = null;

/**
 * @param {Env} env  The Functions environment.
 * @returns {boolean}  True when the provider is configured.
 */
export function providerConfigured(env) {
  return Boolean(env.AUTH_ISSUER && env.AUTH_CLIENT_ID && env.AUTH_CLIENT_SECRET);
}

/**
 * The allowlist check. An empty or missing list refuses everyone (fail closed).
 * @param {Env} env  The Functions environment.
 * @param {string} email  The provider-verified email.
 * @returns {boolean}  True when this email may sign in.
 */
export function isAllowed(env, email) {
  const list = (env.AUTH_ALLOWLIST || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
  return list.includes(email.trim().toLowerCase());
}

/**
 * @param {Env} env  The Functions environment.
 * @returns {Promise<Discovery>}  The provider's endpoints, cached for an hour.
 */
async function discover(env) {
  const issuer = /** @type {string} */ (env.AUTH_ISSUER).replace(/\/+$/, '');
  if (discoveryCache && discoveryCache.issuer === issuer && Date.now() - discoveryCache.at < 3600_000) return discoveryCache.discovery;
  const res = await fetch(`${issuer}/.well-known/openid-configuration`);
  if (!res.ok) throw new Error('discovery failed');
  const discovery = /** @type {Discovery} */ (await res.json());
  if (discovery.issuer.replace(/\/+$/, '') !== issuer) throw new Error('issuer mismatch');
  discoveryCache = { at: Date.now(), issuer, discovery };
  return discovery;
}

/**
 * Begin a sign-in: store the attempt, return the provider's authorize URL and the browser-binding value.
 * @param {Env} env  The Functions environment.
 * @param {string} origin  This site's origin, for the callback address.
 * @returns {Promise<{ url: string, browserToken: string }>}  Where to send the person, and the cookie value.
 */
export async function beginSignIn(env, origin) {
  const d = await discover(env);
  const state = randomToken();
  const nonce = randomToken();
  const verifier = randomToken();
  const browserToken = randomToken();
  const db = /** @type {D1Database} */ (env.DB);
  const now = Math.floor(Date.now() / 1000);
  // Anyone can start a sign-in, and an abandoned attempt is never consumed: sweep the expired ones first, so
  // the table holds at most the attempts of the last ATTEMPT_SECONDS.
  await db.prepare('DELETE FROM auth_attempts WHERE expires_at <= ?').bind(now).run();
  // The cookie holds browserToken; the row key is hash(state + browserToken), so a state alone is useless.
  await db
    .prepare('INSERT INTO auth_attempts (state_hash, nonce, verifier, expires_at) VALUES (?, ?, ?, ?)')
    .bind(await sha256Hex(`${state}.${browserToken}`), nonce, verifier, now + ATTEMPT_SECONDS)
    .run();
  const url = new URL(d.authorization_endpoint);
  url.search = new URLSearchParams({
    response_type: 'code',
    client_id: /** @type {string} */ (env.AUTH_CLIENT_ID),
    redirect_uri: `${origin}/api/auth/callback`,
    scope: 'openid email profile',
    state,
    nonce,
    code_challenge: await sha256B64url(verifier),
    code_challenge_method: 'S256',
  }).toString();
  return { url: url.toString(), browserToken };
}

/**
 * Finish a sign-in: consume the attempt once, exchange the code, verify the ID token.
 * @param {Env} env  The Functions environment.
 * @param {string} origin  This site's origin.
 * @param {string} code  The authorization code.
 * @param {string} state  The state returned by the provider.
 * @param {string | null} browserToken  The value from this browser's attempt cookie.
 * @returns {Promise<Identity>}  The verified identity.
 */
export async function completeSignIn(env, origin, code, state, browserToken) {
  if (!browserToken) throw new Error('no attempt');
  const db = /** @type {D1Database} */ (env.DB);
  const key = await sha256Hex(`${state}.${browserToken}`);
  const attempt = await db
    .prepare('DELETE FROM auth_attempts WHERE state_hash = ? AND expires_at > ? RETURNING nonce, verifier')
    .bind(key, Math.floor(Date.now() / 1000))
    .first();
  if (!attempt) throw new Error('unknown attempt');
  const d = await discover(env);
  const res = await fetch(d.token_endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: `${origin}/api/auth/callback`,
      client_id: /** @type {string} */ (env.AUTH_CLIENT_ID),
      client_secret: /** @type {string} */ (env.AUTH_CLIENT_SECRET),
      code_verifier: String(attempt.verifier),
    }),
  });
  if (!res.ok) throw new Error('token exchange failed');
  const tokens = /** @type {{ id_token?: string }} */ (await res.json());
  if (!tokens.id_token) throw new Error('no id token');
  return verifyIdToken(env, d, tokens.id_token, String(attempt.nonce));
}

/**
 * @param {Env} env  The Functions environment.
 * @param {Discovery} d  The provider's endpoints.
 * @param {string} token  The compact ID token.
 * @param {string} nonce  The nonce stored for this attempt.
 * @returns {Promise<Identity>}  The verified identity; throws on any failed check.
 */
async function verifyIdToken(env, d, token, nonce) {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('malformed token');
  const dec = new TextDecoder();
  const header = JSON.parse(dec.decode(fromB64url(parts[0])));
  const claims = JSON.parse(dec.decode(fromB64url(parts[1])));
  if (header.alg !== 'RS256') throw new Error('unexpected algorithm');
  const jwk = await findKey(d.jwks_uri, header.kid);
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, fromB64url(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  if (!ok) throw new Error('bad signature');
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (claims.iss?.replace(/\/+$/, '') !== d.issuer.replace(/\/+$/, '')) throw new Error('bad issuer');
  if (!aud.includes(env.AUTH_CLIENT_ID)) throw new Error('bad audience');
  if (typeof claims.exp !== 'number' || claims.exp * 1000 < Date.now()) throw new Error('expired');
  // Authorised party: required when the token names several audiences, and must be us whenever it is present.
  if (claims.azp !== undefined && claims.azp !== env.AUTH_CLIENT_ID) throw new Error('bad authorised party');
  if (aud.length > 1 && claims.azp === undefined) throw new Error('missing authorised party');
  // Issued-at and not-before may not lie in the future (60 seconds of clock difference allowed).
  const skew = Date.now() + 60_000;
  if (claims.iat !== undefined && (typeof claims.iat !== 'number' || claims.iat * 1000 > skew)) throw new Error('issued in the future');
  if (claims.nbf !== undefined && (typeof claims.nbf !== 'number' || claims.nbf * 1000 > skew)) throw new Error('not yet valid');
  if (claims.nonce !== nonce) throw new Error('bad nonce');
  if (typeof claims.sub !== 'string' || typeof claims.email !== 'string') throw new Error('missing claims');
  if (claims.email_verified !== true) throw new Error('email not verified');
  return { sub: claims.sub, email: claims.email.trim().toLowerCase(), name: typeof claims.name === 'string' ? claims.name.slice(0, 100) : '' };
}

/**
 * @param {string} uri  The provider's JWKS address.
 * @param {string | undefined} kid  The key id named by the token header.
 * @returns {Promise<JsonWebKey>}  The matching public key; the set is cached for ten minutes.
 */
async function findKey(uri, kid) {
  for (const fresh of [false, true]) {
    if (fresh || !jwksCache || jwksCache.uri !== uri || Date.now() - jwksCache.at > 600_000) {
      const res = await fetch(uri);
      if (!res.ok) throw new Error('jwks failed');
      jwksCache = { at: Date.now(), uri, keys: (await res.json()).keys };
    }
    const hit = /** @type {{ kid?: string, kty?: string }[]} */ (jwksCache.keys).find((k) => k.kid === kid && k.kty === 'RSA');
    if (hit) return /** @type {JsonWebKey} */ (hit);
  }
  throw new Error('unknown key');
}

/**
 * Find or create the user for a verified identity, with a first adult profile.
 * @param {Env} env  The Functions environment.
 * @param {string} provider  The provider label stored with the user.
 * @param {Identity} identity  The verified identity.
 * @returns {Promise<string>}  The user id.
 */
export async function upsertUser(env, provider, identity) {
  const db = /** @type {D1Database} */ (env.DB);
  const existing = await db.prepare('SELECT id FROM users WHERE provider = ? AND provider_sub = ?').bind(provider, identity.sub).first();
  if (existing) {
    await db.prepare('UPDATE users SET email = ? WHERE id = ?').bind(identity.email, String(existing.id)).run();
    return String(existing.id);
  }
  const id = b64url(crypto.getRandomValues(new Uint8Array(16)));
  const profileId = b64url(crypto.getRandomValues(new Uint8Array(16)));
  const now = Math.floor(Date.now() / 1000);
  await db.batch([
    db.prepare('INSERT INTO users (id, email, provider, provider_sub, locale, created_at) VALUES (?, ?, ?, ?, ?, ?)').bind(id, identity.email, provider, identity.sub, 'en', now),
    db.prepare("INSERT INTO profiles (id, user_id, kind, name, locale, created_at) VALUES (?, ?, 'adult', ?, 'en', ?)").bind(profileId, id, identity.name, now),
  ]);
  return id;
}
