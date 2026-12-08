// Unit test of the sign-in token checks in functions/_lib/auth.js, with a fake provider (keys made here,
// fetch replaced, a tiny in-memory stand-in for D1). Run by scripts/test_api.py. No real secret is used.
import { beginSignIn, completeSignIn, isAllowed } from '../functions/_lib/auth.js';
import { b64url } from '../functions/_lib/crypto.js';
import { createSession } from '../functions/_lib/session.js';
import { makeDb } from './fake_d1.mjs';

const ISSUER = 'https://idp.test.invalid';
const enc = (o) => b64url(new TextEncoder().encode(JSON.stringify(o)));
const pair = () => crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const good = await pair();
const other = await pair();
const jwk = { ...(await crypto.subtle.exportKey('jwk', good.publicKey)), kid: 'k1' };

async function sign(privateKey, claims, header = { alg: 'RS256', kid: 'k1' }) {
  const body = `${enc(header)}.${enc(claims)}`;
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', privateKey, new TextEncoder().encode(body)));
  return `${body}.${b64url(sig)}`;
}

const rows = new Map();
const db = { prepare(sql) { return { bind: (...a) => ({
  run: async () => {
    if (sql.startsWith('DELETE FROM auth_attempts WHERE expires_at <= ?')) { for (const [k, r] of rows) if (r.expires_at <= a[0]) rows.delete(k); return; }
    rows.set(a[0], { nonce: a[1], verifier: a[2], expires_at: a[3] });
  },
  first: async () => { const r = rows.get(a[0]); if (!r || r.expires_at <= a[1]) return null; rows.delete(a[0]); return r; },
}) }; } };
const env = { DB: db, AUTH_ISSUER: ISSUER, AUTH_CLIENT_ID: 'client-x', AUTH_CLIENT_SECRET: 'x', AUTH_ALLOWLIST: ' Ann@Test.invalid , b@test.invalid' };

let idToken = '';
globalThis.fetch = async (url) => {
  const u = String(url);
  if (u.endsWith('/.well-known/openid-configuration')) return Response.json({ issuer: ISSUER, authorization_endpoint: `${ISSUER}/authorize`, token_endpoint: `${ISSUER}/token`, jwks_uri: `${ISSUER}/jwks` });
  if (u.endsWith('/jwks')) return Response.json({ keys: [jwk] });
  if (u.endsWith('/token')) return Response.json({ id_token: idToken });
  return new Response('no', { status: 404 });
};

let failed = 0;
const check = (name, ok) => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}`); if (!ok) failed++; };
const base = (nonce, extra = {}) => ({ iss: ISSUER, aud: 'client-x', sub: 's1', email: 'Ann@Test.invalid', email_verified: true, nonce, exp: Math.floor(Date.now() / 1000) + 300, ...extra });

async function attempt(makeToken) {
  const { url, browserToken } = await beginSignIn(env, 'https://site.test.invalid');
  const q = new URL(url).searchParams;
  const nonce = q.get('nonce');
  idToken = await makeToken(nonce);
  return { q, browserToken, finish: (state = q.get('state'), bt = browserToken) => completeSignIn(env, 'https://site.test.invalid', 'code', state, bt) };
}
const rejects = async (p) => { try { await p; return false; } catch { return true; } };

{
  const a = await attempt((n) => sign(good.privateKey, base(n)));
  check('the authorize URL uses PKCE S256, a state and a nonce', a.q.get('code_challenge_method') === 'S256' && a.q.get('state') && a.q.get('nonce') && a.q.get('redirect_uri') === 'https://site.test.invalid/api/auth/callback');
  const id = await a.finish();
  check('a valid token gives a lowercase verified email', id.email === 'ann@test.invalid' && id.sub === 's1');
  check('the same state cannot be used twice', await rejects(a.finish()));
}
check('a wrong browser cookie fails', await rejects((await attempt((n) => sign(good.privateKey, base(n)))).finish(undefined, 'wrong')));
check('a state from another attempt fails', await rejects((await attempt((n) => sign(good.privateKey, base(n)))).finish('nope')));
check('a wrong nonce fails', await rejects((await attempt((n) => sign(good.privateKey, base('other')))).finish()));
check('a wrong audience fails', await rejects((await attempt((n) => sign(good.privateKey, base(n, { aud: 'someone-else' })))).finish()));
check('a wrong issuer fails', await rejects((await attempt((n) => sign(good.privateKey, base(n, { iss: 'https://evil.test.invalid' })))).finish()));
check('an expired token fails', await rejects((await attempt((n) => sign(good.privateKey, base(n, { exp: 1 })))).finish()));
check('a wrong azp fails', await rejects((await attempt((n) => sign(good.privateKey, base(n, { azp: 'someone-else' })))).finish()));
check('several audiences without azp fail', await rejects((await attempt((n) => sign(good.privateKey, base(n, { aud: ['client-x', 'other'] })))).finish()));
check('several audiences with our azp pass', !(await rejects((await attempt((n) => sign(good.privateKey, base(n, { aud: ['client-x', 'other'], azp: 'client-x' })))).finish())));
check('an iat in the future fails', await rejects((await attempt((n) => sign(good.privateKey, base(n, { iat: Math.floor(Date.now() / 1000) + 3600 })))).finish()));
check('an nbf in the future fails', await rejects((await attempt((n) => sign(good.privateKey, base(n, { nbf: Math.floor(Date.now() / 1000) + 3600 })))).finish()));
check('a normal iat and nbf pass', !(await rejects((await attempt((n) => sign(good.privateKey, base(n, { iat: Math.floor(Date.now() / 1000) - 5, nbf: Math.floor(Date.now() / 1000) - 5 })))).finish())));
check('an unverified email fails', await rejects((await attempt((n) => sign(good.privateKey, base(n, { email_verified: false })))).finish()));
check('a missing email_verified claim fails', await rejects((await attempt((n) => sign(good.privateKey, base(n, { email_verified: undefined })))).finish()));
check('a signature from another key fails', await rejects((await attempt((n) => sign(other.privateKey, base(n)))).finish()));
check('alg none fails', await rejects((await attempt(async (n) => `${enc({ alg: 'none', kid: 'k1' })}.${enc(base(n))}.`)).finish()));
check('an unknown key id fails', await rejects((await attempt((n) => sign(good.privateKey, base(n), { alg: 'RS256', kid: 'zzz' }))).finish()));

{
  const nowSec = Math.floor(Date.now() / 1000);
  rows.set('abandoned', { nonce: 'n', verifier: 'v', expires_at: nowSec - 1 });
  rows.set('still-open', { nonce: 'n', verifier: 'v', expires_at: nowSec + 300 });
  await attempt((n) => sign(good.privateKey, base(n)));
  check('starting a sign-in deletes expired attempts and keeps open ones', !rows.has('abandoned') && rows.has('still-open'));
  rows.clear();
}
{
  // A real SQLite database (scripts/fake_d1.mjs) with every migration applied.
  const { sqlite, env: dbEnv } = makeDb();
  const nowSec = Math.floor(Date.now() / 1000);
  sqlite.exec("INSERT INTO users (id, email, provider, provider_sub, locale, created_at) VALUES ('u1','a@test.invalid','test','a','en',0)");
  const add = sqlite.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)');
  add.run('old', 'u1', 0, 1);
  add.run('live', 'u1', nowSec, nowSec + 300);
  const cookie = await createSession(dbEnv, new Request('https://site.test.invalid/'), 'u1');
  const hashes = sqlite.prepare('SELECT token_hash FROM sessions').all().map((r) => r.token_hash);
  check('a new session deletes expired sessions and keeps live ones', !hashes.includes('old') && hashes.includes('live') && hashes.length === 2 && cookie.startsWith('__Host-session='));
}
check('the allowlist ignores case and spaces', isAllowed(env, 'ANN@test.invalid') && isAllowed(env, 'b@test.invalid'));
check('an email off the list is refused', !isAllowed(env, 'c@test.invalid'));
check('an empty allowlist refuses everyone', !isAllowed({ ...env, AUTH_ALLOWLIST: '' }, 'ann@test.invalid') && !isAllowed({}, 'ann@test.invalid'));
process.exit(failed ? 1 : 0);
