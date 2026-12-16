// Unit test of functions/_lib/account.js against fake D1 and R2 (B4-P8): the export copies, and the account delete
// removes, only objects under the prefixes of profiles that pass canAccess for this user. A profile that is not the
// user's (a forged or stale candidate) is never listed, copied or deleted. Also checks the zip's cargo (CRC-32).
// No network, no secret. Run by scripts/test_api.py.
import { buildExport, deleteAccount } from '../functions/_lib/account.js';
import { crc32 } from '../functions/_lib/zip.js';

let failed = 0;
const check = (name, ok) => { if (!ok) failed += 1; console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}`); };

const owned = new Set(['mine|u1']);
const batches = [];
const db = {
  prepare(sql) {
    const stmt = {
      sql, args: [],
      bind(...args) { stmt.args = args; return stmt; },
      async first() {
        if (sql.includes('FROM profiles WHERE id = ? AND user_id = ?')) return owned.has(stmt.args.join('|')) ? { ok: 1 } : null;
        if (sql.includes('FROM users')) return { email: 'a@test.invalid', provider: 'test', provider_sub: 'a', locale: 'en', created_at: 1 };
        return null;
      },
      async all() { return { results: [] }; },
    };
    return stmt;
  },
  async batch(list) { batches.push(list.map((s) => ({ sql: s.sql, args: s.args }))); return []; },
};
const objects = new Map([
  ['p/mine/photos/a.jpg', 'MINE-PHOTO'],
  ['p/mine/audio/b.webm', 'MINE-AUDIO'],
  ['p/theirs/photos/c.jpg', 'THEIRS-PHOTO'],
  ['p/mineX/photos/d.jpg', 'PREFIX-TRAP'],
]);
const deleted = [];
const bucket = {
  async list({ prefix, cursor }) {
    const all = [...objects.keys()].filter((k) => k.startsWith(prefix)).sort();
    const from = cursor ? Number(cursor) : 0;
    const page = all.slice(from, from + 1); // one per page: the cursor must be followed
    return { objects: page.map((key) => ({ key, size: objects.get(key).length })), truncated: from + 1 < all.length, cursor: String(from + 1) };
  },
  async get(key) { return objects.has(key) ? { arrayBuffer: async () => new TextEncoder().encode(objects.get(key)).buffer } : null; },
  async delete(keys) { for (const k of [].concat(keys)) { deleted.push(k); objects.delete(k); } },
};
const env = { DB: db, MEDIA: bucket };
const user = { id: 'u1', email: 'a@test.invalid', locale: 'en' };
const candidates = [{ id: 'mine', kind: 'adult', name: 'Ann', birth_year: null, locale: 'en' }, { id: 'theirs', kind: 'adult', name: 'Bob', birth_year: null, locale: 'en' }];

check('crc32 of "123456789" is cbf43926', crc32(new TextEncoder().encode('123456789')) === 0xcbf43926);

const zip = await buildExport(env, user, candidates);
const text = new TextDecoder().decode(zip);
check('the export holds the user\'s two media files', text.includes('MINE-PHOTO') && text.includes('MINE-AUDIO'));
check('the export holds nothing of the foreign profile', !text.includes('THEIRS-PHOTO') && !text.includes('p/theirs'));
check('a prefix that only starts like the profile id (mineX) is not copied', !text.includes('PREFIX-TRAP'));
check('media is stored under media/<profile>/... (the key without its p/ prefix)', text.includes('media/mine/photos/a.jpg'));

await deleteAccount(env, user, candidates);
check('the delete removed exactly the user\'s two objects', deleted.sort().join() === 'p/mine/audio/b.webm,p/mine/photos/a.jpg', deleted.join());
check('the foreign and look-alike objects are still there', objects.has('p/theirs/photos/c.jpg') && objects.has('p/mineX/photos/d.jpg'));
const sqls = batches[0] || [];
check('the database delete is one batch of 11 statements, every one bound to the user id only', sqls.length === 11 && sqls.every((s) => s.args.length === 1 && s.args[0] === 'u1'));
check('the order is versions, suggestions, interview turns, interviews, allowance counter, media, entries, collections, profiles, sessions, user', ['entry_versions', 'suggestions', 'turns', 'interviews', 'ai_usage', 'media', 'entries', 'collections', 'profiles', 'sessions', 'users'].every((t, i) => sqls[i] && sqls[i].sql.startsWith(`DELETE FROM ${t} `)));

// B4-AUTH0-DELETE: the sign-in record is removed at the provider, with a mocked provider (no network).
const calls = [];
let providerUp = true;
let deleteStatus = 204;
globalThis.fetch = async (url, init = {}) => {
  calls.push({ url: String(url), method: init.method, auth: init.headers && init.headers.Authorization, body: init.body });
  if (String(url).endsWith('/oauth/token')) return providerUp ? new Response(JSON.stringify({ access_token: 'mgmt-token' }), { status: 200 }) : new Response('{}', { status: 500 });
  return new Response(null, { status: deleteStatus });
};
const oidcDb = (sub) => ({
  ...db,
  prepare(sql) {
    const stmt = db.prepare(sql);
    if (sql.includes('FROM users')) stmt.first = async () => ({ provider: 'oidc', provider_sub: sub });
    return stmt;
  },
  async batch(list) { batches.push(list.map((s) => ({ sql: s.sql, args: s.args }))); return []; },
});
const mgmt = { AUTH_ISSUER: 'https://tenant.eu.auth0.test/', AUTH_MGMT_CLIENT_ID: 'mgmt-id', AUTH_MGMT_CLIENT_SECRET: 'mgmt-secret' };

batches.length = 0;
let result = await deleteAccount({ DB: oidcDb('auth0|abc 1') }, user, candidates);
check('without the Management API configured the delete still works and says so', result === 'not_configured' && calls.length === 0 && batches.length === 1);

batches.length = 0;
result = await deleteAccount({ DB: oidcDb('auth0|abc 1'), ...mgmt }, user, candidates);
const del = calls.find((c) => c.method === 'DELETE');
check('the provider record is deleted by its own id, URL-encoded, with the management token', result === 'removed' && del && del.url === 'https://tenant.eu.auth0.test/api/v2/users/auth0%7Cabc%201' && del.auth === 'Bearer mgmt-token');
check('the token request uses the management application, not the sign-in one', JSON.parse(calls[0].body).client_id === 'mgmt-id' && JSON.parse(calls[0].body).audience === 'https://tenant.eu.auth0.test/api/v2/');
check('the database rows are deleted after the provider record', batches.length === 1);

deleteStatus = 404;
batches.length = 0;
result = await deleteAccount({ DB: oidcDb('auth0|gone'), ...mgmt }, user, candidates);
check('a record the provider no longer has counts as removed', result === 'removed' && batches.length === 1);

deleteStatus = 500;
batches.length = 0;
let threw = false;
try { await deleteAccount({ DB: oidcDb('auth0|abc'), ...mgmt }, user, candidates); } catch { threw = true; }
check('a provider failure stops the delete before any database row goes, so it can be repeated', threw && batches.length === 0);

deleteStatus = 204; providerUp = false; batches.length = 0; threw = false;
try { await deleteAccount({ DB: oidcDb('auth0|abc'), ...mgmt }, user, candidates); } catch { threw = true; }
check('a failed management token also stops the delete with the rows in place', threw && batches.length === 0);

providerUp = true; calls.length = 0; batches.length = 0;
result = await deleteAccount({ DB: db, ...mgmt }, user, candidates);
check('a test-login account has no provider record: nothing is called', result === 'not_applicable' && calls.length === 0 && batches.length === 1);

process.exit(failed ? 1 : 0);
