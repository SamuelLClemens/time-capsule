/** GET /api/collections?profile=ID: the profile's collections; the default "My story" is created on first ask. */
import { accessibleProfiles, notFound } from '../../_lib/access.js';
import { listCollections } from '../../_lib/entries.js';
import { json, requireUser } from '../../_lib/session.js';

/**
 * @param {{ request: Request, env: import('../../_lib/db.js').Env }} context  The Pages Functions context.
 * @returns {Promise<Response>}  The collections, 401, or 404 for a profile that is not theirs.
 */
export async function onRequestGet({ request, env }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const profileId = new URL(request.url).searchParams.get('profile') || (await accessibleProfiles(env, user))[0]?.id;
  if (!profileId) return notFound();
  const collections = await listCollections(env, user, profileId);
  return collections ? json({ collections }) : notFound();
}
