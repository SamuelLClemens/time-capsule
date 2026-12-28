/** POST /api/entries/:id/purge: delete one story for good, with all its versions. Someone else's story and a missing one both answer 404; a story not deleted first answers 409. */
import { notFound } from '../../../_lib/access.js';
import { purgeEntry } from '../../../_lib/entries.js';
import { checkOrigin, json, requireUser } from '../../../_lib/session.js';

/**
 * @param {{ request: Request, env: import('../../../_lib/db.js').Env, params: { id?: string | string[] } }} context  The Pages Functions context.
 * @returns {Promise<Response>}  `{ ok: true }` once nothing of the story is left, 401, 403, 404, or 409.
 */
export async function onRequestPost({ request, env, params }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const bad = checkOrigin(request);
  if (bad) return bad;
  const result = await purgeEntry(env, user, String(params.id));
  if (result === 'not_deleted') return json({ error: 'not_deleted' }, 409);
  return result === 'purged' ? json({ ok: true }) : notFound();
}
