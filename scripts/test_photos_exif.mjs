// Unit test of site/js/lib/photos.js (slice 9b): the EXIF reader (both byte orders, bounds, bad data) and the
// metadata stripper, checked against the server's own JPEG check so the two halves agree. No network.
import { readExif, stripJpeg } from '../site/js/lib/photos.js';
import { checkJpeg } from '../functions/_lib/media.js';

let failed = 0;
const check = (name, ok) => { if (!ok) failed += 1; console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}`); };
const seg = (m, body) => [0xff, m, (body.length + 2) >> 8, (body.length + 2) & 255, ...body];
const enc = (s) => [...new TextEncoder().encode(s), 0];

/** Build an EXIF APP1 segment. Entries are { tag, type, count, value: number[] (already in the file's byte order, <= 4 bytes) | offset }. */
function exifSegment(le, { date, dateTag = 0x9003, gps }) {
  const w16 = (n) => (le ? [n & 255, n >> 8] : [n >> 8, n & 255]);
  const w32 = (n) => (le ? [n & 255, (n >> 8) & 255, (n >> 16) & 255, n >>> 24] : [n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255]);
  const entry = (tag, type, count, valueBytes) => [...w16(tag), ...w16(type), ...w32(count), ...valueBytes];
  // Layout: header(8) IFD0 at 8, then exif IFD, gps IFD, then data.
  const ifd0Count = 1 + (gps ? 1 : 0);
  const ifd0Len = 2 + ifd0Count * 12 + 4;
  const exifAt = 8 + ifd0Len;
  const exifLen = 2 + 12 + 4;
  const gpsAt = exifAt + exifLen;
  const gpsLen = 2 + 4 * 12 + 4;
  const dataAt = gpsAt + (gps ? gpsLen : 0);
  const dateBytes = enc(date ?? '2019:07:04 10:11:12');
  const ifd0 = [...w16(ifd0Count), ...entry(0x8769, 4, 1, w32(exifAt)), ...(gps ? entry(0x8825, 4, 1, w32(gpsAt)) : []), ...w32(0)];
  const exif = [...w16(1), ...entry(dateTag, 2, dateBytes.length, w32(dataAt)), ...w32(0)];
  const rat = (d, m, s) => [...w32(d), ...w32(1), ...w32(m), ...w32(1), ...w32(s * 100), ...w32(100)];
  let data = [...dateBytes];
  let gpsIfd = [];
  if (gps) {
    const latAt = dataAt + data.length;
    const lngAt = latAt + 24;
    gpsIfd = [...w16(4), ...entry(1, 2, 2, [gps.latRef.charCodeAt(0), 0, 0, 0]), ...entry(2, 5, 3, w32(latAt)), ...entry(3, 2, 2, [gps.lngRef.charCodeAt(0), 0, 0, 0]), ...entry(4, 5, 3, w32(lngAt)), ...w32(0)];
    data = [...data, ...rat(...gps.lat), ...rat(...gps.lng)];
  }
  const tiff = [...(le ? [0x49, 0x49] : [0x4d, 0x4d]), ...w16(42), ...w32(8), ...ifd0, ...exif, ...gpsIfd, ...data];
  return seg(0xe1, [...enc('Exif').slice(0, 4), 0, 0, ...tiff]);
}

/** A valid small JPEG with the given extra segments after SOI. */
function jpeg(extra = []) {
  return new Uint8Array([
    0xff, 0xd8, ...extra,
    ...seg(0xdb, [0, ...new Array(64).fill(8)]),
    ...seg(0xc0, [8, 0, 8, 0, 8, 1, 1, 0x11, 0]),
    ...seg(0xc4, [0, ...new Array(16).fill(0), 0]),
    ...seg(0xda, [1, 1, 0, 0, 63, 0]),
    0x12, 0x34, 0xff, 0xd9,
  ]);
}

for (const le of [true, false]) {
  const name = le ? 'little-endian' : 'big-endian';
  const a = readExif(jpeg(exifSegment(le, { date: '2019:07:04 10:11:12' })));
  check(`${name}: date read`, a.takenAt === '2019-07-04' && a.lat === null && a.lng === null);
  const b = readExif(jpeg(exifSegment(le, { date: '2020:12:31 23:59:59', gps: { latRef: 'S', lat: [33, 51, 54], lng: [151, 12, 30], lngRef: 'W' } })));
  check(`${name}: south and west place read as negative degrees`, b.takenAt === '2020-12-31' && Math.abs(b.lat + 33.865) < 1e-6 && Math.abs(b.lng + 151.2083333) < 1e-5);
  const c = readExif(jpeg(exifSegment(le, { date: '2018:01:02 03:04:05', dateTag: 0x9004 })));
  check(`${name}: digitised date used when the original date is missing`, c.takenAt === '2018-01-02');
}
check('a zero-zero place is ignored', readExif(jpeg(exifSegment(true, { gps: { latRef: 'N', lat: [0, 0, 0], lngRef: 'E', lng: [0, 0, 0] } }))).lat === null);
check('a date before 1826 is ignored', readExif(jpeg(exifSegment(true, { date: '0000:00:00 00:00:00' }))).takenAt === null);
check('a month of 13 is ignored', readExif(jpeg(exifSegment(true, { date: '2019:13:04 10:11:12' }))).takenAt === null);
check('no EXIF gives nothing', readExif(jpeg()).takenAt === null);
check('not a JPEG gives nothing', readExif(new Uint8Array([1, 2, 3, 4, 5])).takenAt === null);
check('an empty file gives nothing and does not throw', readExif(new Uint8Array(0)).lat === null);
const whole = jpeg(exifSegment(true, { date: '2019:07:04 10:11:12', gps: { latRef: 'N', lat: [10, 0, 0], lngRef: 'E', lng: [20, 0, 0] } }));
let threw = false;
for (let n = 0; n < whole.length; n++) { try { readExif(whole.subarray(0, n)); } catch { threw = true; } }
check('every truncation of a file with EXIF is read without throwing', !threw);
const flipped = new Uint8Array(whole);
for (let i = 0; i < flipped.length; i += 7) flipped[i] ^= 0xa5;
let threw2 = false;
try { readExif(flipped); } catch { threw2 = true; }
check('damaged bytes are read without throwing', !threw2);

// Stripper against the server's check.
const dirty = jpeg([...seg(0xe0, [0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]), ...exifSegment(true, { gps: { latRef: 'N', lat: [1, 2, 3], lngRef: 'E', lng: [4, 5, 6] } }), ...seg(0xe2, enc('ICC_PROFILE')), ...seg(0xed, enc('Photoshop 3.0')), ...seg(0xfe, enc('comment'))]);
check('the server refuses the dirty file', checkJpeg(dirty) === null);
const clean = stripJpeg(dirty);
check('the stripped file passes the server check', clean !== null && checkJpeg(clean) !== null);
check('the stripped file carries no EXIF text', clean !== null && !new TextDecoder('latin1').decode(clean).includes('Exif') && !new TextDecoder('latin1').decode(clean).includes('ICC_PROFILE'));
check('the stripped file keeps its size and the picture bytes', clean !== null && checkJpeg(clean)?.width === 8 && clean.at(-2) === 0xff && clean.at(-1) === 0xd9);
check('a file with no metadata is returned unchanged', JSON.stringify([...stripJpeg(jpeg())]) === JSON.stringify([...jpeg()]));
check('stripping something that is not a JPEG gives null', stripJpeg(new Uint8Array([1, 2, 3, 4])) === null);
check('stripping a truncated file gives null', stripJpeg(dirty.subarray(0, 30)) === null);

if (failed) { console.log(`${failed} check(s) failed`); process.exit(1); }
console.log('all photo browser checks pass');
