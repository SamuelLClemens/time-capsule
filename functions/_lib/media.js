/**
 * Photos (slice 9). The browser resizes a photo and strips its metadata before upload, but the server never trusts
 * that: `checkJpeg` refuses any file that carries an application segment other than the plain JFIF header (EXIF, XMP
 * and IPTC all live in the others), a comment, or bytes after the end of the image. The R2 key is made here from
 * the entry's own profile and a fresh id, never taken from the client. Every read and write asks `canAccess`.
 */
import { canAccess } from './access.js';
import { cleanDate, cleanId } from './entries.js';

/** @typedef {import('./db.js').Env} Env */
/** @typedef {import('./session.js').User} User */

/** Largest stored photo, in bytes (the browser sends about 300 KB to 1 MB). */
export const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
/** Largest width or height, in pixels (the browser sends at most 1600). */
export const MAX_PHOTO_SIDE = 4096;
/** Most photos one story may hold. */
export const MAX_PHOTOS_PER_ENTRY = 20;

/**
 * @typedef {Object} Photo
 * @property {string} id
 * @property {string} entry_id
 * @property {number} bytes
 * @property {number | null} width
 * @property {number | null} height
 * @property {string | null} taken_at
 * @property {number | null} lat  Present only when the person chose to keep the place.
 * @property {number | null} lng
 */

/**
 * @param {Env} env  The Functions environment.
 * @returns {D1Database}  The database.
 */
function db(env) {
  return /** @type {D1Database} */ (env.DB);
}

/**
 * Check that the bytes are one baseline or progressive JPEG with no metadata, and read its size.
 * Allowed before the image data: the start marker, one JFIF header (APP0), tables, frame, restart interval and
 * scan headers. Refused: APP1 to APP15 (EXIF, XMP, IPTC, ICC), comments, any unknown marker, a missing or
 * misplaced end marker, and bytes after the end.
 * @param {Uint8Array} b  The uploaded bytes.
 * @returns {{ width: number, height: number } | null}  The pixel size, or null when the file is refused.
 */
export function checkJpeg(b) {
  const n = b.length;
  if (n < 4 || b[0] !== 0xff || b[1] !== 0xd8 || b[n - 2] !== 0xff || b[n - 1] !== 0xd9) return null;
  let i = 2;
  let size = null;
  let scans = 0;
  let sawApp0 = false;
  while (i < n) {
    if (b[i] !== 0xff) return null;
    while (b[i] === 0xff && i < n) i += 1; // fill bytes
    const marker = b[i];
    i += 1;
    if (marker === 0xd9) return i === n && size && scans > 0 ? size : null;
    if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01 || marker === 0xd8) return null;
    if (i + 2 > n) return null;
    const length = (b[i] << 8) | b[i + 1];
    if (length < 2 || i + length > n) return null;
    if (marker === 0xe0) {
      if (sawApp0) return null;
      sawApp0 = true;
    } else if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      if (size || length < 8) return null;
      size = { height: (b[i + 3] << 8) | b[i + 4], width: (b[i + 5] << 8) | b[i + 6] };
    } else if (marker !== 0xdb && marker !== 0xc4 && marker !== 0xdd && marker !== 0xda) {
      return null; // APP1..APP15, comment, arithmetic or lossless frames, anything else
    }
    i += length;
    if (marker === 0xda) {
      // Entropy-coded data: only stuffed zeros, restart markers and fill bytes may appear until the next real marker.
      while (i < n) {
        if (b[i] !== 0xff) { i += 1; continue; }
        const next = b[i + 1];
        if (next === 0x00 || (next >= 0xd0 && next <= 0xd7) || next === 0xff) { i += next === 0xff ? 1 : 2; continue; }
        break;
      }
      scans += 1;
    }
  }
  return null;
}

/**
 * @param {unknown} value  A latitude or longitude from the form.
 * @param {number} limit  90 or 180.
 * @returns {number | null}  The number rounded to 5 decimals (about a metre), or null.
 */
function cleanCoord(value, limit) {
  if (typeof value !== 'string' || !/^-?\d{1,3}(\.\d{1,12})?$/.test(value)) return null;
  const n = Number(value);
  return Math.abs(n) <= limit ? Math.round(n * 1e5) / 1e5 : null;
}

/**
 * @param {{ id?: unknown, taken_at?: unknown, lat?: unknown, lng?: unknown }} fields  Text fields of the upload form.
 * @returns {{ id: string, takenAt: string | null, lat: number | null, lng: number | null } | null}  Clean values, or null when one is bad.
 */
export function cleanPhotoFields(fields) {
  const id = cleanId(fields.id);
  const hasTaken = typeof fields.taken_at === 'string' && fields.taken_at !== '';
  const takenAt = hasTaken ? cleanDate(fields.taken_at) : null;
  const hasPlace = (typeof fields.lat === 'string' && fields.lat !== '') || (typeof fields.lng === 'string' && fields.lng !== '');
  const lat = hasPlace ? cleanCoord(fields.lat, 90) : null;
  const lng = hasPlace ? cleanCoord(fields.lng, 180) : null;
  if (!id || (hasTaken && !takenAt) || (hasPlace && (lat === null || lng === null))) return null;
  return { id, takenAt, lat, lng };
}

/**
 * Store one photo for a story the caller owns. A repeat of the same id (a retry after a lost answer) changes nothing.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} entryId  The story the photo belongs to.
 * @param {Uint8Array} bytes  The uploaded file.
 * @param {{ id: string, takenAt: string | null, lat: number | null, lng: number | null }} meta  Clean form values.
 * @returns {Promise<{ ok: true, created: boolean, photo: Photo } | { ok: false, error: 'not_found' | 'bad_file' | 'too_many' | 'unavailable' }>}  The result.
 */
export async function addPhoto(env, user, entryId, bytes, meta) {
  if (!env.MEDIA || !(await canAccess(env, user, 'entry', entryId, 'write'))) return { ok: false, error: 'not_found' };
  const existing = await db(env).prepare('SELECT id, entry_id, bytes, width, height, taken_at, lat, lng FROM media WHERE id = ?').bind(meta.id).first();
  if (existing) {
    return existing.entry_id === entryId && (await canAccess(env, user, 'media', meta.id, 'write'))
      ? { ok: true, created: false, photo: /** @type {Photo} */ (/** @type {unknown} */ (existing)) }
      : { ok: false, error: 'not_found' };
  }
  const size = bytes.length <= MAX_PHOTO_BYTES ? checkJpeg(bytes) : null;
  if (!size || size.width < 1 || size.height < 1 || size.width > MAX_PHOTO_SIDE || size.height > MAX_PHOTO_SIDE) return { ok: false, error: 'bad_file' };
  const owner = await db(env).prepare('SELECT profile_id FROM entries WHERE id = ?').bind(entryId).first();
  const count = await db(env).prepare('SELECT COUNT(*) AS n FROM media WHERE entry_id = ?').bind(entryId).first();
  if (!owner) return { ok: false, error: 'not_found' };
  if (Number(count?.n) >= MAX_PHOTOS_PER_ENTRY) return { ok: false, error: 'too_many' };
  const key = `p/${owner.profile_id}/photos/${meta.id}.jpg`;
  await env.MEDIA.put(key, bytes, { httpMetadata: { contentType: 'image/jpeg' } });
  try {
    await db(env).prepare(
      'INSERT INTO media (id, profile_id, entry_id, kind, r2_key, bytes, width, height, taken_at, lat, lng, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    ).bind(meta.id, owner.profile_id, entryId, 'photo', key, bytes.length, size.width, size.height, meta.takenAt, meta.lat, meta.lng, Math.floor(Date.now() / 1000)).run();
  } catch {
    // The row may exist all the same (two tabs sent this id). The object goes only when no row points at it; when
    // that cannot be read, it stays. Anything else is answered "unavailable", so the device keeps the photo.
    const rows = await db(env).prepare('SELECT id, entry_id, bytes, width, height, taken_at, lat, lng, r2_key FROM media WHERE id = ? OR r2_key = ?').bind(meta.id, key).all().catch(() => null);
    if (!rows) return { ok: false, error: 'unavailable' };
    const found = /** @type {(Photo & { r2_key: string })[]} */ (/** @type {unknown} */ (rows.results ?? []));
    if (!found.some((r) => r.r2_key === key)) await env.MEDIA.delete(key);
    const same = found.find((r) => r.id === meta.id && r.entry_id === entryId);
    if (!same || !(await canAccess(env, user, 'media', meta.id, 'write'))) return { ok: false, error: 'unavailable' };
    const { r2_key: _key, ...photo } = same;
    return { ok: true, created: false, photo };
  }
  return { ok: true, created: true, photo: { id: meta.id, entry_id: entryId, bytes: bytes.length, width: size.width, height: size.height, taken_at: meta.takenAt, lat: meta.lat, lng: meta.lng } };
}

/**
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} entryId  The story.
 * @returns {Promise<Photo[] | null>}  Its photos oldest first, or null when the story is not theirs.
 */
export async function listPhotos(env, user, entryId) {
  if (!(await canAccess(env, user, 'entry', entryId, 'read'))) return null;
  const { results } = await db(env).prepare(
    'SELECT id, entry_id, bytes, width, height, taken_at, lat, lng FROM media WHERE entry_id = ? ORDER BY created_at, id',
  ).bind(entryId).all();
  return /** @type {any} */ (results);
}

/**
 * The stored file of one photo.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} id  The photo id.
 * @returns {Promise<R2ObjectBody | null>}  The object, or null when missing or not theirs.
 */
export async function readPhoto(env, user, id) {
  if (!env.MEDIA || !(await canAccess(env, user, 'media', id, 'read'))) return null;
  const row = await db(env).prepare('SELECT r2_key FROM media WHERE id = ?').bind(id).first();
  return row ? env.MEDIA.get(String(row.r2_key)) : null;
}

/**
 * Remove one photo for good (object first, then the row, so a failure can be repeated).
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} id  The photo id.
 * @returns {Promise<boolean>}  True when it existed, was theirs, and is gone.
 */
export async function removePhoto(env, user, id) {
  if (!env.MEDIA || !(await canAccess(env, user, 'media', id, 'write'))) return false;
  const row = await db(env).prepare('SELECT r2_key FROM media WHERE id = ?').bind(id).first();
  if (!row) return false;
  await env.MEDIA.delete(String(row.r2_key));
  await db(env).prepare('DELETE FROM media WHERE id = ?').bind(id).run();
  return true;
}
