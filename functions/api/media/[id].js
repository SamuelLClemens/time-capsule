/** GET and DELETE /api/media/:id. Someone else's photo and a missing one both answer 404; signed out answers 401. */
import { notFound } from '../../_lib/access.js';
import { readPhoto, removePhoto } from '../../_lib/media.js';
import { checkOrigin, json, requireUser } from '../../_lib/session.js';

/** @typedef {{ request: Request, env: import('../../_lib/db.js').Env, params: { id?: string | string[] } }} Context */

/**
 * @param {Context} context  The Pages Functions context.
 * @returns {Promise<Response>}  The JPEG, kept out of shared caches, 401, or 404.
 */
export async function onRequestGet({ request, env, params }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const object = await readPhoto(env, user, String(params.id));
  if (!object) return notFound();
  return new Response(object.body, {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

/**
 * @param {Context} context  The Pages Functions context.
 * @returns {Promise<Response>}  `{ ok: true }`, 401, 403, or 404.
 */
export async function onRequestDelete({ request, env, params }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const bad = checkOrigin(request);
  if (bad) return bad;
  return (await removePhoto(env, user, String(params.id))) ? json({ ok: true }) : notFound();
}
