/** GET /api/collections?profile=ID: the profile's collections (the default "My story" is created on first ask); POST /api/collections: start a trip, journal or custom collection. */
import { accessibleProfiles, notFound } from '../../_lib/access.js';
import { cleanId, createCollection, listCollections } from '../../_lib/entries.js';
import { checkOrigin, json, requireUser } from '../../_lib/session.js';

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

/** @type {('trip' | 'journal' | 'custom')[]} */
const TYPES = ['trip', 'journal', 'custom'];

/**
 * @param {{ request: Request, env: import('../../_lib/db.js').Env }} context  The Pages Functions context.
 * @returns {Promise<Response>}  The collection (201 new, 200 when the same id was already saved), 400, 401, 403, 404 (also for an id that is someone else's), or 409.
 */
export async function onRequestPost({ request, env }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const bad = checkOrigin(request);
  if (bad) return bad;
  const body = /** @type {Record<string, unknown>} */ (await request.json().catch(() => ({})));
  const id = cleanId(body.id);
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const profile = body.profile_id == null ? (await accessibleProfiles(env, user))[0]?.id : body.profile_id;
  const type = TYPES.find((x) => x === body.type);
  if (!id || !type || title === '' || title.length > 100 || typeof profile !== 'string') return json({ error: 'bad_input' }, 400);
  const result = await createCollection(env, user, { id, profileId: profile, type, title });
  if (!result.ok) return result.error === 'conflict' ? json({ error: 'conflict' }, 409) : notFound();
  return json(result.collection, result.created ? 201 : 200);
}
