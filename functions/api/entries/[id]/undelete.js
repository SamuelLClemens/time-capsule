/** POST /api/entries/:id/undelete: Undo for a delete. Someone else's entry and a missing one both answer 404. */
import { notFound } from '../../../_lib/access.js';
import { undeleteEntry } from '../../../_lib/entries.js';
import { checkOrigin, json, requireUser } from '../../../_lib/session.js';

/**
 * @param {{ request: Request, env: import('../../../_lib/db.js').Env, params: { id?: string | string[] } }} context  The Pages Functions context.
 * @returns {Promise<Response>}  The entry back on the timeline, 401, 403, or 404.
 */
export async function onRequestPost({ request, env, params }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const bad = checkOrigin(request);
  if (bad) return bad;
  const result = await undeleteEntry(env, user, String(params.id));
  return result.ok ? json(result.entry) : notFound();
}
