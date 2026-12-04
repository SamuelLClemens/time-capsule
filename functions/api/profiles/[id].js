/** GET and PATCH /api/profiles/:id. Someone else's profile and a missing one both answer 404. */
import { notFound } from '../../_lib/access.js';
import { getProfile, renameProfile } from '../../_lib/profiles.js';
import { checkOrigin, json, requireUser } from '../../_lib/session.js';

/** @typedef {{ request: Request, env: import('../../_lib/db.js').Env, params: { id?: string | string[] } }} Context */

/**
 * @param {Context} context  The Pages Functions context.
 * @returns {Promise<Response>}  The profile, 401 when signed out, or 404.
 */
export async function onRequestGet({ request, env, params }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const profile = await getProfile(env, user, String(params.id));
  return profile ? json(profile) : notFound();
}

/**
 * @param {Context} context  The Pages Functions context.
 * @returns {Promise<Response>}  The renamed profile, 400 for a bad name, 401, 403 for a wrong origin, or 404.
 */
export async function onRequestPatch({ request, env, params }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const bad = checkOrigin(request);
  if (bad) return bad;
  const body = /** @type {{ name?: unknown }} */ (await request.json().catch(() => ({})));
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 100) return json({ error: 'bad_input' }, 400);
  const profile = await renameProfile(env, user, String(params.id), name);
  return profile ? json(profile) : notFound();
}
