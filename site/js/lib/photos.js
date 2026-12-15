/**
 * Photos in the browser: read the date and the place from the original, then upload a resized copy that carries
 * no metadata. The server refuses any JPEG with EXIF, XMP, IPTC, ICC or a comment (functions/_lib/media.js); this
 * file makes sure a browser-made copy is clean, whatever the browser writes into its canvas output.
 * The parser reads bytes with bounds checks and never throws: a damaged file simply has no date.
 */

/** The longest side of an uploaded copy, in pixels. */
export const MAX_SIDE = 1600;

/**
 * @typedef {Object} PhotoFacts
 * @property {string | null} takenAt  YYYY-MM-DD from the camera clock, or null.
 * @property {number | null} lat  Degrees, or null.
 * @property {number | null} lng  Degrees, or null.
 */

/**
 * Read one EXIF value from a TIFF block.
 * @param {DataView} v  The TIFF block (starts at the byte-order mark).
 * @param {boolean} le  True for little-endian ("II").
 * @param {number} entry  Offset of the 12-byte IFD entry.
 * @returns {{ tag: number, type: number, count: number, at: number }}  `at` is where the value bytes start.
 */
function readEntry(v, le, entry) {
  const type = v.getUint16(entry + 2, le);
  const count = v.getUint32(entry + 4, le);
  const size = ({ 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1 }[type] ?? 1) * count;
  return { tag: v.getUint16(entry, le), type, count, at: size <= 4 ? entry + 8 : v.getUint32(entry + 8, le) };
}

/**
 * Walk one IFD and return its entries by tag.
 * @param {DataView} v
 * @param {boolean} le
 * @param {number} offset  Where the IFD starts in the TIFF block.
 * @returns {Map<number, { tag: number, type: number, count: number, at: number }>}
 */
function readIfd(v, le, offset) {
  const out = new Map();
  if (offset < 8 || offset + 2 > v.byteLength) return out;
  const n = Math.min(v.getUint16(offset, le), 200);
  for (let i = 0; i < n; i++) {
    const at = offset + 2 + i * 12;
    if (at + 12 > v.byteLength) break;
    const e = readEntry(v, le, at);
    out.set(e.tag, e);
  }
  return out;
}

/**
 * @param {DataView} v
 * @param {{ at: number, count: number }} e
 * @returns {string}  The ASCII value without the trailing zero byte.
 */
function readAscii(v, e) {
  if (e.at < 0 || e.at + e.count > v.byteLength || e.count > 64) return '';
  let s = '';
  for (let i = 0; i < e.count; i++) {
    const c = v.getUint8(e.at + i);
    if (c === 0) break;
    s += String.fromCharCode(c);
  }
  return s;
}

/**
 * Degrees from three rationals (degrees, minutes, seconds).
 * @param {DataView} v
 * @param {boolean} le
 * @param {{ at: number, count: number }} e
 * @returns {number | null}
 */
function readDegrees(v, le, e) {
  if (e.count !== 3 || e.at < 0 || e.at + 24 > v.byteLength) return null;
  let total = 0;
  for (let i = 0; i < 3; i++) {
    const num = v.getUint32(e.at + i * 8, le);
    const den = v.getUint32(e.at + i * 8 + 4, le);
    if (den === 0) return null;
    total += num / den / 60 ** i;
  }
  return Number.isFinite(total) ? total : null;
}

/**
 * Read the capture date and the place from a JPEG's EXIF block.
 * @param {Uint8Array} bytes  The original file.
 * @returns {PhotoFacts}
 */
export function readExif(bytes) {
  /** @type {PhotoFacts} */
  const none = { takenAt: null, lat: null, lng: null };
  try {
    if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return none;
    let p = 2;
    while (p + 4 <= bytes.length && bytes[p] === 0xff) {
      const marker = bytes[p + 1];
      if (marker === 0xd9 || marker === 0xda) break;
      const len = (bytes[p + 2] << 8) | bytes[p + 3];
      if (len < 2) break;
      const isExif = marker === 0xe1 && len >= 14 && String.fromCharCode(...bytes.subarray(p + 4, p + 8)) === 'Exif';
      if (isExif) return parseTiff(new DataView(bytes.buffer, bytes.byteOffset + p + 10, Math.min(len - 8, bytes.length - p - 10)));
      p += 2 + len;
    }
  } catch { /* a damaged file has no facts */ }
  return none;
}

/**
 * @param {DataView} v  The TIFF block.
 * @returns {PhotoFacts}
 */
function parseTiff(v) {
  /** @type {PhotoFacts} */
  const out = { takenAt: null, lat: null, lng: null };
  const mark = v.getUint16(0, false);
  if (mark !== 0x4949 && mark !== 0x4d4d) return out;
  const le = mark === 0x4949;
  if (v.getUint16(2, le) !== 42) return out;
  const ifd0 = readIfd(v, le, v.getUint32(4, le));
  const exifPtr = ifd0.get(0x8769);
  const exif = exifPtr ? readIfd(v, le, v.getUint32(exifPtr.at, le)) : new Map();
  const dateEntry = exif.get(0x9003) ?? exif.get(0x9004) ?? ifd0.get(0x0132);
  const m = dateEntry ? /^(\d{4}):(\d{2}):(\d{2})/.exec(readAscii(v, dateEntry)) : null;
  if (m && Number(m[1]) >= 1826 && Number(m[2]) >= 1 && Number(m[2]) <= 12 && Number(m[3]) >= 1 && Number(m[3]) <= 31) out.takenAt = `${m[1]}-${m[2]}-${m[3]}`;
  const gpsPtr = ifd0.get(0x8825);
  if (gpsPtr) {
    const gps = readIfd(v, le, v.getUint32(gpsPtr.at, le));
    const latRef = gps.get(1), lat = gps.get(2), lngRef = gps.get(3), lng = gps.get(4);
    if (latRef && lat && lngRef && lng) {
      const la = readDegrees(v, le, lat);
      const ln = readDegrees(v, le, lng);
      const south = readAscii(v, latRef) === 'S';
      const west = readAscii(v, lngRef) === 'W';
      if (la !== null && ln !== null && la <= 90 && ln <= 180 && !(la === 0 && ln === 0)) {
        out.lat = south ? -la : la;
        out.lng = west ? -ln : ln;
      }
    }
  }
  return out;
}

/**
 * Remove every metadata segment from a JPEG (APP1 to APP15 and comments), keeping the picture. A browser's canvas
 * output normally has none; this is the guarantee for the ones that add a colour profile.
 * @param {Uint8Array} bytes
 * @returns {Uint8Array | null}  The clean file, or null when the input is not a JPEG this walker understands.
 */
export function stripJpeg(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  /** @type {Uint8Array[]} */
  const parts = [bytes.subarray(0, 2)];
  let p = 2;
  while (p + 4 <= bytes.length) {
    if (bytes[p] !== 0xff) return null;
    const marker = bytes[p + 1];
    if (marker === 0xda) { parts.push(bytes.subarray(p)); p = bytes.length; break; }
    const len = (bytes[p + 2] << 8) | bytes[p + 3];
    if (len < 2 || p + 2 + len > bytes.length) return null;
    const drop = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (!drop) parts.push(bytes.subarray(p, p + 2 + len));
    p += 2 + len;
  }
  if (p !== bytes.length) return null;
  const out = new Uint8Array(parts.reduce((n, a) => n + a.length, 0));
  let at = 0;
  for (const a of parts) { out.set(a, at); at += a.length; }
  return out;
}

/**
 * @typedef {Object} Prepared
 * @property {Blob} blob  A clean JPEG, at most MAX_SIDE on its longest side.
 * @property {PhotoFacts} facts  Read from the original before it was re-encoded.
 */

/**
 * Read the facts, then re-encode: the canvas drops every metadata block, the orientation is applied to the pixels.
 * @param {File} file  The picture the person chose.
 * @returns {Promise<Prepared | null>}  Null when the browser cannot read the picture.
 */
export async function preparePhoto(file) {
  const facts = readExif(new Uint8Array(await file.arrayBuffer()));
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    return null;
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const raw = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
  if (!raw) return null;
  const clean = stripJpeg(new Uint8Array(await /** @type {Blob} */ (raw).arrayBuffer()));
  if (!clean) return null;
  return { blob: new Blob([/** @type {BlobPart} */ (clean)], { type: 'image/jpeg' }), facts };
}
