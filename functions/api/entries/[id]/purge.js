/** POST /api/entries/:id/purge: delete one story for good, with all its versions. Someone else's story and a missing one both answer 404. */
import { notFound } from '../../../_lib/access.js';
import { purgeEntry } from '../../../_lib/entries.js';
import { checkOrigin, json, requireUser } from '../../../_lib/session.js';

/**
 * @param {{ request: Request, env: import('../../../_lib/db.js').Env, params: { id?: string | string[] } }} context  The Pages Functions context.
 * @returns {Promise<Response>}  `{ ok: true }` once nothing of the story is left, 401, 403, or 404.
 */
export async function onRequestPost({ request, env, params }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const bad = checkOrigin(request);
  if (bad) return bad;
  return (await purgeEntry(env, user, String(params.id))) ? json({ ok: true }) : notFound();
}
