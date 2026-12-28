// Foreign, missing and own ids on every endpoint that takes an id (slice B4-P15, audit F12): an id that belongs
// to someone else must answer exactly like an id that does not exist (404, same body). Calls the endpoint
// handlers directly on an in-memory database; no network, no live database. Run by scripts/test_api.py.
import { makeDb } from './fake_d1.mjs';
import { createSession } from '../functions/_lib/session.js';
import * as entriesIndex from '../functions/api/entries/index.js';
import * as entriesId from '../functions/api/entries/[id].js';
import * as profilesId from '../functions/api/profiles/[id].js';
import * as itvIndex from '../functions/api/interviews/index.js';
import * as itvId from '../functions/api/interviews/[id].js';
import * as itvTurn from '../functions/api/interviews/[id]/turn.js';
import * as itvLeave from '../functions/api/interviews/[id]/leave-out.js';
import * as itvEnd from '../functions/api/interviews/[id]/end.js';
import * as writeApi from '../functions/api/write.js';
import * as editApi from '../functions/api/edit.js';
import * as keepApi from '../functions/api/entries/[id]/keep.js';
import * as collections from '../functions/api/collections/index.js';

const { sqlite, env } = makeDb();
const now = 1_800_000_000;
for (const u of ['a', 'b']) {
  sqlite.exec(`INSERT INTO users (id, email, provider, provider_sub, locale, created_at) VALUES ('${u}','${u}@test.invalid','test','${u}','en',${now})`);
  sqlite.exec(`INSERT INTO profiles (id, user_id, kind, name, locale, created_at) VALUES ('p${u}','${u}','adult','','en',${now})`);
}
env.AUTH_ALLOWLIST = 'a@test.invalid,b@test.invalid';
const origin = 'https://be4now.test';
const login = async (u) => /__Host-session=([^;]+)/.exec(await createSession(env, new Request(origin), u))[1];
const tok = { a: await login('a'), b: await login('b') };
const call = async (who, handler, method, path, body, params = {}) => {
  const request = new Request(origin + path, {
    method, headers: { Cookie: `__Host-session=${tok[who]}`, Origin: origin, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const res = await handler({ request, env, params });
  return { status: res.status, body: await res.json().catch(() => null) };
};
let failed = 0;
const check = (name, ok) => { if (!ok) failed += 1; console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}`); };
const same = (x, y) => x.status === y.status && JSON.stringify(x.body) === JSON.stringify(y.body);

const e1 = 'entry-of-a-0123456789';
const made = await call('a', entriesIndex.onRequestPost, 'POST', '/api/entries', { id: e1, profile_id: 'pa', occurred_at: '2026-12-01', text: 'First words' });
check('A creates an entry (201)', made.status === 201);
const retry = await call('a', entriesIndex.onRequestPost, 'POST', '/api/entries', { id: e1, profile_id: 'pa', occurred_at: '2026-12-01', text: 'First words' });
check('A sends the same id again: a harmless retry (200)', retry.status === 200);

const take = await call('b', entriesIndex.onRequestPost, 'POST', '/api/entries', { id: e1, profile_id: 'pb', occurred_at: '2026-12-01', text: 'taken' });
const intoForeignProfile = await call('b', entriesIndex.onRequestPost, 'POST', '/api/entries', { id: 'fresh-id-0123456789', profile_id: 'pa', occurred_at: '2026-12-01', text: 'x' });
check('POST /api/entries: B using A\'s entry id answers 404 (was 409)', take.status === 404);
check('that answer equals the answer for a profile that is not B\'s', same(take, intoForeignProfile));
check('B\'s attempt changed nothing', sqlite.prepare('SELECT text FROM entries WHERE id = ?').get(e1).text === 'First words');
const cols = await call('a', collections.onRequestGet, 'GET', '/api/collections?profile=pa');
const foreignCol = await call('b', entriesIndex.onRequestPost, 'POST', '/api/entries', { id: 'fresh-id-9876543210', profile_id: 'pb', collection_id: cols.body.collections[0].id, occurred_at: '2026-12-01', text: 'x' });
check('POST /api/entries: a collection id of another person answers 404', foreignCol.status === 404 && same(foreignCol, take));

const ghost = 'ghost-id-0123456789';
const cases = [
  ['GET /api/entries/:id', entriesId.onRequestGet, 'GET', null, e1],
  ['PATCH /api/entries/:id', entriesId.onRequestPatch, 'PATCH', { text: 'z' }, e1],
  ['DELETE /api/entries/:id', entriesId.onRequestDelete, 'DELETE', null, e1],
  ['GET /api/profiles/:id', profilesId.onRequestGet, 'GET', null, 'pa'],
  ['PATCH /api/profiles/:id', profilesId.onRequestPatch, 'PATCH', { name: 'z' }, 'pa'],
];
for (const [name, handler, method, body, foreign] of cases) {
  const f = await call('b', handler, method, '/api/x', body, { id: foreign });
  const m = await call('b', handler, method, '/api/x', body, { id: ghost });
  check(`${name}: a foreign id answers exactly like a missing id (404)`, f.status === 404 && same(f, m));
  // Measured values, printed so a review can read them: status and body length for the taken and the free id.
  console.log(`      ${name}: taken id ${f.status}/${JSON.stringify(f.body).length} bytes, free id ${m.status}/${JSON.stringify(m.body).length} bytes`);
}
// Creating with a free client id succeeds (201) and with a taken one answers 404: creation cannot hide that, and
// the ids are random 128-bit values chosen by the browser, so a probe learns nothing it can search with.
// Recorded here so a change in this known difference is noticed (docs/sessions.md).
const freeCreate = await call('b', entriesIndex.onRequestPost, 'POST', '/api/entries', { id: 'free-create-0123456789', profile_id: 'pb', occurred_at: '2026-12-01', text: 'x' });
check('POST /api/entries: known difference, a free id creates (201) while a taken id answers 404', freeCreate.status === 201 && take.status === 404);
check('after all of that A\'s entry and profile are untouched',
  sqlite.prepare('SELECT text, deleted_at FROM entries WHERE id = ?').get(e1).deleted_at === null && sqlite.prepare("SELECT name FROM profiles WHERE id = 'pa'").get().name === '');
const own = await call('a', entriesId.onRequestGet, 'GET', '/api/x', null, { id: e1 });
check('GET /api/entries/:id: the owner\'s own id answers 200', own.status === 200 && own.body.id === e1);
const ownP = await call('a', profilesId.onRequestPatch, 'PATCH', '/api/x', { name: 'Ann' }, { id: 'pa' });
check('PATCH /api/profiles/:id: the owner\'s own id answers 200', ownP.status === 200 && ownP.body.name === 'Ann');
const ownE = await call('a', entriesId.onRequestPatch, 'PATCH', '/api/x', { text: 'Second' }, { id: e1 });
check('PATCH /api/entries/:id: the owner\'s own id answers 200', ownE.status === 200 && ownE.body.text === 'Second');
const ownD = await call('a', entriesId.onRequestDelete, 'DELETE', '/api/x', null, { id: e1 });
check('DELETE /api/entries/:id: the owner\'s own id answers 200', ownD.status === 200);
const gone = await call('a', entriesId.onRequestGet, 'GET', '/api/x', null, { id: e1 });
const none = await call('a', entriesId.onRequestGet, 'GET', '/api/x', null, { id: ghost });
check('a deleted entry answers like a missing one (404)', gone.status === 404 && same(gone, none));
const mine2 = await call('a', entriesIndex.onRequestPost, 'POST', '/api/entries', { id: e1, profile_id: 'pa', occurred_at: '2026-12-01', text: 'again' });
check('the owner reusing their own id still gets a result, never a 404 leak of another person (200 retry)', mine2.status === 200);

// Slice 10: the interview endpoints. A foreign interview id answers exactly like a missing one.
const iv = 'interview-of-a-0123456789';
const madeIv = await call('a', itvIndex.onRequestPost, 'POST', '/api/interviews', { id: iv, profile_id: 'pa', level: 'lead', language: 'en' });
check('POST /api/interviews: A starts one (201)', madeIv.status === 201);
const takeIv = await call('b', itvIndex.onRequestPost, 'POST', '/api/interviews', { id: iv, profile_id: 'pb' });
const intoForeign = await call('b', itvIndex.onRequestPost, 'POST', '/api/interviews', { id: 'fresh-interview-012345', profile_id: 'pa' });
check('POST /api/interviews: B using A\'s id or A\'s profile answers 404, both alike', takeIv.status === 404 && same(takeIv, intoForeign));
for (const [name, handler, method, body] of [
  ['GET /api/interviews/:id', itvId.onRequestGet, 'GET', null],
  ['POST /api/interviews/:id/turn', itvTurn.onRequestPost, 'POST', { consent: true, answer: 'x' }],
  ['POST /api/interviews/:id/leave-out', itvLeave.onRequestPost, 'POST', { turn_id: 'x' }],
  ['POST /api/interviews/:id/end', itvEnd.onRequestPost, 'POST', {}],
]) {
  const f = await call('b', handler, method, '/api/x', body, { id: iv });
  const m = await call('b', handler, method, '/api/x', body, { id: ghost });
  check(`${name}: a foreign id answers exactly like a missing id (404)`, f.status === 404 && same(f, m));
}
const ownIv = await call('a', itvId.onRequestGet, 'GET', '/api/x', null, { id: iv });
check('GET /api/interviews/:id: the owner\'s own id answers 200', ownIv.status === 200 && ownIv.body.interview.id === iv);
const noKey = await call('a', itvTurn.onRequestPost, 'POST', '/api/x', { consent: true }, { id: iv });
check('POST /api/interviews/:id/turn: with no key the answer is 503 ai_off, and an answer is not asked for first', noKey.status === 503 && noKey.body.error === 'ai_off');
const noConsent = await call('a', itvTurn.onRequestPost, 'POST', '/api/x', {}, { id: iv });
check('POST /api/interviews/:id/turn: without consent the answer is 400 consent_required', noConsent.status === 400 && noConsent.body.error === 'consent_required');
// Slice 11: write, edit and keep. A foreign story or interview id answers exactly like a missing one.
await call('a', entriesIndex.onRequestPost, 'POST', '/api/entries', { id: 'story-of-a-0123456789', profile_id: 'pa', occurred_at: '2026-12-01', text: 'Words' });
for (const [name, handler, body, params] of [
  ['POST /api/write (entry)', writeApi.onRequestPost, { consent: true }, null],
  ['POST /api/edit', editApi.onRequestPost, { consent: true, request: 'it was 1963' }, null],
  ['POST /api/entries/:id/keep', keepApi.onRequestPost, { text: 'x', made_by: 'ai_change', base: 1 }, true],
]) {
  const f = await call('b', handler, 'POST', '/api/x', params ? body : { ...body, entry_id: 'story-of-a-0123456789' }, params ? { id: 'story-of-a-0123456789' } : {});
  const m = await call('b', handler, 'POST', '/api/x', params ? body : { ...body, entry_id: ghost }, params ? { id: ghost } : {});
  check(`${name}: a foreign id answers exactly like a missing id (404)`, f.status === 404 && same(f, m));
}
const fIv = await call('b', writeApi.onRequestPost, 'POST', '/api/x', { consent: true, interview_id: iv });
const mIv = await call('b', writeApi.onRequestPost, 'POST', '/api/x', { consent: true, interview_id: ghost });
check('POST /api/write (interview): a foreign interview id answers exactly like a missing one (404)', fIv.status === 404 && same(fIv, mIv));
const wOff = await call('a', writeApi.onRequestPost, 'POST', '/api/x', { consent: true, entry_id: 'story-of-a-0123456789' });
check('POST /api/write: with no key the answer is 503 ai_off', wOff.status === 503 && wOff.body.error === 'ai_off');
const eNo = await call('a', editApi.onRequestPost, 'POST', '/api/x', { entry_id: 'story-of-a-0123456789', request: 'x' });
check('POST /api/edit: without consent the answer is 400 consent_required', eNo.status === 400 && eNo.body.error === 'consent_required');
process.exit(failed ? 1 : 0);
