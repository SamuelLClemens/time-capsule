/** POST /api/media (add one photo to a story) and GET /api/media?entry=ID (list a story's photos). */
import { notFound } from '../../_lib/access.js';
import { cleanId } from '../../_lib/entries.js';
import { MAX_PHOTO_BYTES, addPhoto, cleanPhotoFields, listPhotos } from '../../_lib/media.js';
import { rateLimit } from '../../_lib/ratelimit.js';
import { checkOrigin, json, requireUser } from '../../_lib/session.js';

/**
 * @param {{ request: Request, env: import('../../_lib/db.js').Env }} context  The Pages Functions context.
 * @returns {Promise<Response>}  `{ photos }`, 400, 401, or 404 (a story that is not theirs).
 */
export async function onRequestGet({ request, env }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const entry = cleanId(new URL(request.url).searchParams.get('entry'));
  if (!entry) return json({ error: 'bad_input' }, 400);
  const photos = await listPhotos(env, user, entry);
  return photos ? json({ photos }) : notFound();
}

/**
 * Multipart form: `file` (a JPEG), `entry_id`, `id` (client-chosen, so a retry changes nothing), and optionally
 * `taken_at`, and `lat` with `lng` (only when the person chose to keep the place).
 * @param {{ request: Request, env: import('../../_lib/db.js').Env }} context  The Pages Functions context.
 * @returns {Promise<Response>}  The photo (201 new, 200 repeat), 400, 401, 403, 404, 411, 413, 429, or 503.
 */
export async function onRequestPost({ request, env }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const bad = checkOrigin(request);
  if (bad) return bad;
  const limited = await rateLimit(env, request, 'media');
  if (limited) return limited;
  const length = request.headers.get('Content-Length') ?? '';
  if (!/^\d+$/.test(length)) return json({ error: 'length_required' }, 411); // no declared size, nothing is read
  if (Number(length) > MAX_PHOTO_BYTES + 4096) return json({ error: 'too_large' }, 413);
  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  const entry = cleanId(form?.get('entry_id'));
  if (!form || !(file instanceof File) || !entry) return json({ error: 'bad_input' }, 400);
  const meta = cleanPhotoFields({ id: form.get('id'), taken_at: form.get('taken_at') ?? '', lat: form.get('lat') ?? '', lng: form.get('lng') ?? '' });
  if (!meta) return json({ error: 'bad_input' }, 400);
  const result = await addPhoto(env, user, entry, new Uint8Array(await file.arrayBuffer()), meta);
  if (result.ok) return json(result.photo, result.created ? 201 : 200);
  if (result.error === 'bad_file') return json({ error: 'bad_file' }, 400);
  if (result.error === 'too_many') return json({ error: 'too_many' }, 400);
  if (result.error === 'unavailable') return json({ error: 'unavailable' }, 503);
  return notFound();
}
