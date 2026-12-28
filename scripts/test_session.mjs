// Unit test of the session lifetime and rotation in functions/_lib/session.js (slice B4-P15): idle limit 7 days,
// absolute limit 30 days, activity slides only the idle limit, sign-in and a change of privilege replace the token
// and end the old one, and rotation cannot extend the absolute limit. A throwaway in-memory SQLite database with
// every migration applied and a controllable clock; no network, no live database, no secret. Run by scripts/test_api.py.
import nodeCrypto from 'node:crypto';
import { makeDb } from './fake_d1.mjs';
import { sha256Hex } from '../functions/_lib/crypto.js';
import { ABSOLUTE_SECONDS, IDLE_SECONDS, createSession, endSession, getUser, requireUser, rotateSession } from '../functions/_lib/session.js';

const { sqlite, env } = makeDb();
sqlite.exec("INSERT INTO users (id, email, provider, provider_sub, locale, created_at) VALUES ('u1','a@test.invalid','test','a','en',0), ('u2','b@test.invalid','test','b','en',0)");

env.AUTH_ALLOWLIST = 'a@test.invalid, b@test.invalid';
let clock = 1_800_000_000;
Date.now = () => clock * 1000;
const DAY = 86400;
let failed = 0;
const check = (name, ok) => { if (!ok) failed += 1; console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}`); };

const req = (token) => new Request('https://be4now.test/api/me', { headers: token ? { Cookie: `__Host-session=${token}` } : {} });
const tokenOf = (setCookie) => /__Host-session=([^;]+)/.exec(setCookie)?.[1];
const rows = () => sqlite.prepare('SELECT * FROM sessions').all();

check('the limits are 7 days idle and 30 days absolute', IDLE_SECONDS === 7 * DAY && ABSOLUTE_SECONDS === 30 * DAY);

const cookie = await createSession(env, req(), 'u1');
const t1 = tokenOf(cookie);
check('sign-in sets a __Host- cookie that is HttpOnly, Secure, SameSite=Lax with Max-Age 30 days',
  /HttpOnly/.test(cookie) && /Secure/.test(cookie) && /SameSite=Lax/.test(cookie) && cookie.includes(`Max-Age=${30 * DAY}`));
check('the database holds the hash of the token, never the token', rows().length === 1 && rows()[0].token_hash === await sha256Hex(t1) && rows()[0].token_hash !== t1);
check('the new session is valid', (await getUser(env, req(t1)))?.id === 'u1');
check('the idle limit is 7 days from sign-in', rows()[0].expires_at === clock + IDLE_SECONDS);

// Idle expiry
clock += IDLE_SECONDS - 60;
check('just inside the idle limit it still works', (await getUser(env, req(t1)))?.id === 'u1');
check('that request moved the idle limit forward', rows()[0].expires_at === clock + IDLE_SECONDS);
clock += IDLE_SECONDS + 1;
check('idle for more than 7 days: the session is over', (await getUser(env, req(t1))) === null);

// Sliding stops at the absolute limit
const c2 = await createSession(env, req(), 'u1');
const t2 = tokenOf(c2);
const born = clock;
for (let i = 0; i < 4; i += 1) { clock += 6 * DAY; if (clock - born < ABSOLUTE_SECONDS) await getUser(env, req(t2)); }
check('a session in daily use is still valid after 24 days', clock - born === 24 * DAY && (await getUser(env, req(t2)))?.id === 'u1');
check('sliding never pushes the end past the absolute limit', rows().every((r) => r.expires_at <= r.created_at + ABSOLUTE_SECONDS));
clock = born + ABSOLUTE_SECONDS - 10;
await getUser(env, req(t2));
check('the idle end is capped at the absolute end', rows().find((r) => r.token_hash === nodeCrypto.createHash('sha256').update(t2).digest('hex'))?.expires_at === born + ABSOLUTE_SECONDS);
clock = born + ABSOLUTE_SECONDS + 1;
check('after 30 days the session is over even when used every day', (await getUser(env, req(t2))) === null);

// Rotation at sign-in
clock += 10;
const a = tokenOf(await createSession(env, req(), 'u1'));
const b = tokenOf(await createSession(env, req(a), 'u1'));
check('signing in with a cookie already present issues a different token', a !== b);
check('the old token stops working at once', (await getUser(env, req(a))) === null);
check('the new token works', (await getUser(env, req(b)))?.id === 'u1');
const planted = tokenOf(await createSession(env, req('planted'), 'u1'));
check('a token planted before sign-in is never accepted', (await getUser(env, req('planted'))) === null && planted !== 'planted');
check('another device is not signed out by a sign-in elsewhere', (await getUser(env, req(b)))?.id === 'u1');
const other = tokenOf(await createSession(env, req(b), 'u2'));
check('signing in as another person with the first one\'s cookie ends the first one\'s session', (await getUser(env, req(b))) === null && (await getUser(env, req(other)))?.id === 'u2');

// Rotation at a change of privilege
clock += 5 * DAY;
const user = await getUser(env, req(other));
const before = sqlite.prepare('SELECT created_at FROM sessions WHERE token_hash = ?').get(await sha256Hex(other)).created_at;
const rotated = await rotateSession(env, req(other), user);
const t3 = tokenOf(rotated);
check('a change of privilege issues a new token', Boolean(t3) && t3 !== other);
check('the token from before the change is dead', (await getUser(env, req(other))) === null);
check('the new token works and belongs to the same person', (await getUser(env, req(t3)))?.id === 'u2');
check('rotation keeps the sign-in time, so it cannot extend the 30 days',
  sqlite.prepare('SELECT created_at FROM sessions WHERE token_hash = ?').get(await sha256Hex(t3)).created_at === before);
check('rotation without a live session issues nothing', (await rotateSession(env, req('nope'), user)) === null && (await rotateSession(env, req(), user)) === null);
check('rotation refuses a session that belongs to someone else', (await rotateSession(env, req(t3), { id: 'u1', email: '', locale: 'en' })) === null);

// An address taken off the allowlist loses every session at its next request
const kept = tokenOf(await createSession(env, req(), 'u2'));
const gone1 = tokenOf(await createSession(env, req(), 'u1'));
const gone2 = tokenOf(await createSession(env, req(), 'u1'));
env.AUTH_ALLOWLIST = 'B@test.invalid';
check('a removed address is signed out at once', (await getUser(env, req(gone1))) === null);
check('and all its sessions are deleted, on other devices too', rows().every((r) => r.user_id !== 'u1'));
check('an address still on the list stays signed in', (await getUser(env, req(kept)))?.id === 'u2');
env.AUTH_ALLOWLIST = '';
check('an empty list lets nobody stay signed in', (await getUser(env, req(kept))) === null);
env.AUTH_ALLOWLIST = 'a@test.invalid, b@test.invalid';
check('adding the address back does not revive a deleted session', (await getUser(env, req(gone2))) === null);

// Sign-out and clean-up
const cleared = await endSession(env, req(t3));
check('sign-out clears the cookie and ends the session', /Max-Age=0/.test(cleared) && (await getUser(env, req(t3))) === null);
clock += ABSOLUTE_SECONDS + 1;
await createSession(env, req(), 'u1');
check('expired rows are removed when a new session starts', rows().length === 1);

// Words kept on a device name their owner; another signed-in account is refused.
const t4 = tokenOf(await createSession(env, req(), 'u2'));
const named = (account) => new Request('https://be4now.test/api/entries', { headers: { Cookie: `__Host-session=${t4}`, ...(account ? { 'X-Account': account } : {}) } });
const refused = await requireUser(env, named('u1'));
check('words of one account are refused under another', refused instanceof Response && refused.status === 401);
check('the owner itself, and a request naming nobody, pass', (await requireUser(env, named('u2'))).id === 'u2' && (await requireUser(env, named(''))).id === 'u2');

process.exit(failed ? 1 : 0);
