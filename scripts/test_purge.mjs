// B4-PURGE: the 30-day job erases a story deleted 31 days ago and keeps one deleted 29 days ago or not deleted at all;
// the log holds ids and a time only. In-memory database; no network, no live database. Run by scripts/test_api.py.
import { makeDb } from './fake_d1.mjs';
import { purgeEntry } from '../functions/_lib/entries.js';
import { purgeExpired, RETENTION_DAYS } from '../functions/_lib/purge.js';

const { sqlite, env } = makeDb();
const now = 1_800_000_000;
const day = 86400;
sqlite.exec(`INSERT INTO users (id, email, provider, provider_sub, locale, created_at) VALUES ('u','u@test.invalid','test','u','en',${now})`);
sqlite.exec(`INSERT INTO profiles (id, user_id, kind, name, locale, created_at) VALUES ('p','u','adult','','en',${now})`);
sqlite.exec(`INSERT INTO collections (id, profile_id, type, title, created_at) VALUES ('c','p','life_story','My story',${now})`);
const add = (id, deletedAt) => {
  sqlite.exec(`INSERT INTO entries (id, profile_id, collection_id, occurred_at, text, deleted_at, created_at, updated_at) VALUES ('${id}','p','c','1990','words of ${id}',${deletedAt ?? 'NULL'},1,1)`);
  sqlite.exec(`INSERT INTO entry_versions (id, entry_id, n, text, made_by, created_at) VALUES ('v-${id}','${id}',1,'words of ${id}','person',1)`);
};
add('old31', now - 31 * day);
add('edge30', now - 30 * day);
add('new29', now - 29 * day);
add('alive', null);
let failed = 0;
const check = (name, ok) => { if (!ok) failed += 1; console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}`); };
const has = (id) => sqlite.prepare('SELECT 1 FROM entries WHERE id = ?').get(id) !== undefined;
const versions = (id) => sqlite.prepare('SELECT 1 FROM entry_versions WHERE entry_id = ?').get(id) !== undefined;

check('retention is 30 days', RETENTION_DAYS === 30);
const res = await purgeExpired(env, now);
check('2 stories erased (31 and 30 days)', res.erased === 2);
check('deleted 31 days ago: story and its versions are gone', !has('old31') && !versions('old31'));
check('deleted 30 days ago: gone (the promise is within 30 days)', !has('edge30') && !versions('edge30'));
check('deleted 29 days ago: kept, with its versions', has('new29') && versions('new29'));
check('not deleted: kept', has('alive') && versions('alive'));
const log = sqlite.prepare('SELECT * FROM purge_log ORDER BY entry_id').all();
check('the log holds the 2 ids', log.length === 2 && log[0].entry_id === 'edge30' && log[1].entry_id === 'old31');
check('the log has an id and a time and nothing else', Object.keys(log[0]).sort().join() === 'entry_id,purged_at');
check('no words of an erased story remain anywhere in the log', !JSON.stringify(log).includes('words of'));
const again = await purgeExpired(env, now);
check('running again changes nothing', again.erased === 0 && has('new29'));
const later = await purgeExpired(env, now + 2 * day);
check('two days later the 29-day story is erased too', later.erased === 1 && !has('new29') && has('alive'));
const restored = (() => { add('back', now - 40 * day); sqlite.exec("UPDATE entries SET deleted_at = NULL WHERE id = 'back'"); return true; })();
check('a story that was restored is never touched', restored && (await purgeExpired(env, now + 2 * day)).erased === 0 && has('back'));

// Slice 9: photos go with the story. Objects first; with no bucket bound the story is kept for the next run.
const objects = new Set(['p/p/photos/m1.jpg', 'p/p/photos/m2.jpg', 'p/p/photos/keep.jpg']);
const bucket = { async delete(k) { for (const key of [].concat(k)) objects.delete(key); } };
const photo = (id, entry) => sqlite.exec(`INSERT INTO media (id, profile_id, entry_id, kind, r2_key, bytes, created_at) VALUES ('${id}','p','${entry}','photo','p/p/photos/${id}.jpg',10,1)`);
add('ph1', now - 40 * day); add('ph2', now - 40 * day); add('phalive', null);
photo('m1', 'ph1'); photo('m2', 'ph1'); photo('keep', 'phalive');
let threw = false;
try { await purgeExpired(env, now + 2 * day); } catch { threw = true; }
check('photos on record and no bucket bound: the job stops and keeps the story', threw && has('ph1') && sqlite.prepare("SELECT COUNT(*) AS n FROM media WHERE entry_id = 'ph1'").get().n === 2);
const withBucket = { ...env, MEDIA: bucket };
const r3 = await purgeExpired(withBucket, now + 2 * day);
check('with the bucket the story, its photo rows and its objects are erased', r3.erased >= 2 && !has('ph1') && !has('ph2')
  && sqlite.prepare("SELECT COUNT(*) AS n FROM media WHERE entry_id = 'ph1'").get().n === 0 && !objects.has('p/p/photos/m1.jpg') && !objects.has('p/p/photos/m2.jpg'));
check('the photo of a story that is not deleted is untouched', objects.has('p/p/photos/keep.jpg') && sqlite.prepare("SELECT COUNT(*) AS n FROM media WHERE entry_id = 'phalive'").get().n === 1);
// Undo arriving while the job runs, after it has listed the story: nothing of it may be erased or logged.
add('race', now - 40 * day);
photo('racem', 'race');
objects.add('p/p/photos/racem.jpg');
const restoring = { ...withBucket, DB: { ...env.DB, prepare: (sql) => (sql.startsWith('SELECT id FROM entries WHERE deleted_at') ? { bind: (...a) => ({ all: async () => {
  const found = await env.DB.prepare(sql).bind(...a).all();
  sqlite.exec("UPDATE entries SET deleted_at = NULL WHERE id = 'race'");
  return found;
} }) } : env.DB.prepare(sql)) } };
const raced = await purgeExpired(restoring, now + 2 * day);
check('restored mid-run: the story and its versions survive', has('race') && versions('race'));
check('restored mid-run: its photo row and object survive', objects.has('p/p/photos/racem.jpg') && sqlite.prepare("SELECT 1 FROM media WHERE id = 'racem'").get() !== undefined);
check('restored mid-run: not logged and not counted as erased', sqlite.prepare("SELECT 1 FROM purge_log WHERE entry_id = 'race'").get() === undefined && raced.erased === 0);

// "Delete for good" works only on a story the person has already deleted.
const user = { id: 'u', email: '', locale: 'en' };
check('delete for good refuses a live story and erases nothing', (await purgeEntry(withBucket, user, 'race')) === 'not_deleted'
  && has('race') && versions('race') && objects.has('p/p/photos/racem.jpg'));
sqlite.exec(`UPDATE entries SET deleted_at = ${now} WHERE id = 'race'`);
check('delete for good erases a deleted story, its versions and photo', (await purgeEntry(withBucket, user, 'race')) === 'purged'
  && !has('race') && !versions('race') && !objects.has('p/p/photos/racem.jpg'));
check('delete for good of a missing story', (await purgeEntry(withBucket, user, 'race')) === 'not_found');
process.exit(failed ? 1 : 0);
