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

process.exit(failed ? 1 : 0);
