// Unit test of functions/_lib/media.js (slice 9): the JPEG check that enforces "a stored copy has no metadata",
// the form-field cleaning, and the erase helper with a fake bucket. No network, no secret. Run by scripts/test_api.py.
import { checkJpeg, cleanPhotoFields, MAX_PHOTO_SIDE } from '../functions/_lib/media.js';
import { eraseEntryMedia } from '../functions/_lib/media_erase.js';

let failed = 0;
const check = (name, ok) => { if (!ok) failed += 1; console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}`); };

/** A structurally valid JPEG: APP0, DQT, SOF0, DHT, SOS, data with a stuffed zero and a restart marker, EOI. */
function jpeg({ w = 640, h = 480, extra = [], tail = [], skipApp0 = false } = {}) {
  const seg = (m, body) => [0xff, m, (body.length + 2) >> 8, (body.length + 2) & 255, ...body];
  const out = [0xff, 0xd8];
  if (!skipApp0) out.push(...seg(0xe0, [0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]));
  for (const e of extra) out.push(...e);
  out.push(...seg(0xdb, [0, ...new Array(64).fill(8)]));
  out.push(...seg(0xc0, [8, h >> 8, h & 255, w >> 8, w & 255, 1, 1, 0x11, 0]));
  out.push(...seg(0xc4, [0, ...new Array(16).fill(0), 0]));
  out.push(...seg(0xda, [1, 1, 0, 0, 63, 0]));
  out.push(0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56);
  out.push(0xff, 0xd9, ...tail);
  return new Uint8Array(out);
}
const seg = (m, body) => [0xff, m, (body.length + 2) >> 8, (body.length + 2) & 255, ...body];
const enc = (s) => [...new TextEncoder().encode(s)];

check('a plain JPEG passes and its size is read', (() => { const r = checkJpeg(jpeg()); return r.width === 640 && r.height === 480; })());
check('a JPEG with EXIF (APP1 "Exif") is refused', checkJpeg(jpeg({ extra: [seg(0xe1, [...enc('Exif\0\0'), 1, 2, 3])] })) === null);
check('a JPEG with XMP (APP1) is refused', checkJpeg(jpeg({ extra: [seg(0xe1, enc('http://ns.adobe.com/xap/1.0/\0<x:xmpmeta/>'))] })) === null);
check('a JPEG with IPTC (APP13) is refused', checkJpeg(jpeg({ extra: [seg(0xed, enc('Photoshop 3.0\0'))] })) === null);
check('a JPEG with an ICC profile (APP2) is refused', checkJpeg(jpeg({ extra: [seg(0xe2, enc('ICC_PROFILE\0'))] })) === null);
check('a JPEG with a comment is refused', checkJpeg(jpeg({ extra: [seg(0xfe, enc('hello'))] })) === null);
check('a second JFIF header is refused', checkJpeg(jpeg({ extra: [seg(0xe0, [0x4a, 0x46, 0x49, 0x46, 0])] })) === null);
check('bytes after the end marker are refused', checkJpeg(jpeg({ tail: [0xff, 0xe1, 0, 2] })) === null);
check('a file without the JPEG start is refused', checkJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0xff, 0xd9])) === null);
check('a truncated JPEG is refused', checkJpeg(jpeg().slice(0, 40)) === null);
check('empty and tiny inputs are refused', checkJpeg(new Uint8Array()) === null && checkJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xd9])) === null);
check('an APP1 hidden inside the image data (after SOS) is refused', checkJpeg(new Uint8Array([...jpeg().slice(0, -2), 0xff, 0xe1, 0, 4, 0, 0, 0xff, 0xd9])) === null);
check('a JPEG with no APP0 still passes (the browser encoder may omit it)', checkJpeg(jpeg({ skipApp0: true })) !== null);
check('the side limit is 4096', MAX_PHOTO_SIDE === 4096 && checkJpeg(jpeg({ w: 5000, h: 10 })).width === 5000);

const id = 'a'.repeat(20);
check('fields: id only is fine', cleanPhotoFields({ id })?.takenAt === null);
check('fields: a bad id is refused', cleanPhotoFields({ id: 'short' }) === null);
check('fields: a date and a place are kept and the place is rounded', JSON.stringify(cleanPhotoFields({ id, taken_at: '2024-05-17', lat: '32.0853123456', lng: '34.7818' })) === JSON.stringify({ id, takenAt: '2024-05-17', lat: 32.08531, lng: 34.7818 }));
check('fields: a latitude without a longitude is refused', cleanPhotoFields({ id, lat: '32.1' }) === null);
check('fields: out of range or not a number is refused', cleanPhotoFields({ id, lat: '91', lng: '0' }) === null && cleanPhotoFields({ id, lat: 'x', lng: '0' }) === null);
check('fields: a bad date is refused', cleanPhotoFields({ id, taken_at: 'yesterday' }) === null);

// eraseEntryMedia: objects first, rows after; no bucket with photos on record throws and deletes no row.
const log = [];
const mkdb = (keys) => ({
  prepare(sql) {
    const st = { sql, args: [], bind(...a) { st.args = a; return st; }, async all() { return { results: keys.map((k) => ({ r2_key: k })) }; }, async run() { log.push(`row:${sql.split(' ')[0]}`); } };
    return st;
  },
});
const bucket = { async delete(k) { log.push(`object:${[].concat(k).join(',')}`); } };
await eraseEntryMedia({ DB: mkdb(['p/x/photos/1.jpg', 'p/x/photos/2.jpg']), MEDIA: bucket }, 'e1');
check('erase: both objects go first, then the rows', log.join('|') === 'object:p/x/photos/1.jpg,p/x/photos/2.jpg|row:DELETE');
log.length = 0;
let threw = false;
try { await eraseEntryMedia({ DB: mkdb(['p/x/photos/1.jpg']) }, 'e1'); } catch { threw = true; }
check('erase: photos on record and no bucket throws and deletes nothing', threw && log.length === 0);
log.length = 0;
await eraseEntryMedia({ DB: mkdb([]) }, 'e1');
check('erase: a story with no photos needs no bucket and touches nothing', log.length === 0);

// A failed INSERT must never lose a photo (the same id from two tabs, or a transient D1 error).
const { makeDb } = await import('./fake_d1.mjs');
const { addPhoto } = await import('../functions/_lib/media.js');
{
  const { sqlite, env } = makeDb();
  sqlite.exec("INSERT INTO users (id, email, provider, provider_sub, locale, created_at) VALUES ('u','u@test.invalid','test','u','en',1)");
  sqlite.exec("INSERT INTO profiles (id, user_id, kind, name, locale, created_at) VALUES ('p','u','adult','','en',1)");
  sqlite.exec("INSERT INTO collections (id, profile_id, type, title, created_at) VALUES ('c','p','life_story','t',1)");
  sqlite.exec("INSERT INTO entries (id, profile_id, collection_id, occurred_at, text, created_at, updated_at) VALUES ('e','p','c','1990','words',1,1)");
  const objects = new Set();
  const MEDIA = { async put(k) { objects.add(k); }, async delete(k) { objects.delete(k); } };
  const user = { id: 'u', email: '', locale: 'en' };
  const meta = { id, takenAt: null, lat: null, lng: null };
  const failing = (before) => ({ MEDIA, DB: { ...env.DB, prepare: (sql) => (sql.startsWith('INSERT INTO media')
    ? { bind: (...a) => ({ run: async () => { await before(sql, a); throw new Error('d1'); } }) }
    : env.DB.prepare(sql)) } });
  const transient = await addPhoto(failing(async () => {}), user, 'e', jpeg(), meta);
  check('insert fails and no row exists: answered unavailable (to be retried), the object is removed', transient.ok === false && transient.error === 'unavailable' && objects.size === 0);
  const raced = await addPhoto(failing(async (sql, a) => { await env.DB.prepare(sql).bind(...a).run(); }), user, 'e', jpeg(), meta);
  check('insert fails because the row is already there: success, and the object is kept', raced.ok === true && raced.created === false && objects.size === 1);
}

// POST /api/media needs a declared length, so the size limit is known before the body is read.
{
  const { sqlite, env } = makeDb();
  env.AUTH_ALLOWLIST = 'u@test.invalid';
  sqlite.exec("INSERT INTO users (id, email, provider, provider_sub, locale, created_at) VALUES ('u','u@test.invalid','test','u','en',1)");
  const { createSession } = await import('../functions/_lib/session.js');
  const { onRequestPost } = await import('../functions/api/media/index.js');
  const origin = 'https://be4now.test';
  const token = /__Host-session=([^;]+)/.exec(await createSession(env, new Request(origin), 'u'))[1];
  const send = async (length) => (await onRequestPost({ env, request: new Request(`${origin}/api/media`, {
    method: 'POST', body: 'x', headers: { Cookie: `__Host-session=${token}`, Origin: origin, ...(length === null ? {} : { 'Content-Length': length }) },
  }) })).status;
  check('upload without Content-Length is refused (411)', await send(null) === 411);
  check('upload with a Content-Length that is not a number is refused (411)', await send('abc') === 411);
  check('upload that declares too much is refused (413)', await send('99999999') === 413);
  check('upload with a plain length goes on to the form check (400 here)', await send('1') === 400);
}

// The device queue: a photo leaves it only when the server has it; a final refusal stays, marked, for the person to see.
{
  const rows = new Map();
  const request = (result) => { const r = { result }; queueMicrotask(() => r.onsuccess?.()); return r; };
  const store = { put: (v) => { rows.set(v.id, v); return request(v.id); }, getAll: () => request([...rows.values()]), delete: (k) => { rows.delete(k); return request(undefined); } };
  globalThis.indexedDB = { open: () => request({ transaction: () => ({ objectStore: () => store }) }) };
  globalThis.window = { dispatchEvent: () => true, addEventListener: () => {} };
  let answer = 201;
  let posts = 0;
  globalThis.fetch = async (url) => {
    if (String(url) === '/api/me') return Response.json({ user: { id: 'u' }, profiles: [] });
    posts += 1;
    return Response.json({}, { status: answer });
  };
  const q = await import('../site/js/lib/photo-queue.js');
  const photo = (pid) => ({ id: pid, entryId: 'e', blob: new Blob(['x']), takenAt: null, place: null });
  for (const status of [429, 401, 503]) {
    rows.clear(); answer = status;
    await q.queuePhoto(photo('one'), 'u');
    await q.flushPhotos();
    check(`queue: a ${status} answer keeps the photo waiting`, rows.size === 1 && !rows.get('one').refused);
  }
  rows.clear(); answer = 400;
  await q.queuePhoto(photo('one'), 'u');
  await q.flushPhotos();
  check('queue: a final refusal keeps the photo, marked with the refusal', rows.get('one')?.refused === 400);
  posts = 0;
  await q.flushPhotos();
  check('queue: a refused photo is not sent again by itself', posts === 0 && rows.size === 1);
  answer = 201;
  await q.retryPhotos('e');
  check('queue: trying again sends it and empties the queue', posts === 1 && rows.size === 0);
  answer = 404;
  await q.queuePhoto(photo('two'), 'u');
  await q.flushPhotos();
  await q.dropRefused('e');
  check('queue: the person can remove a refused photo', rows.size === 0);
}

process.exit(failed ? 1 : 0);
