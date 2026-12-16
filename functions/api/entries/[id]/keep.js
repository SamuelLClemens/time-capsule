/** POST /api/entries/:id/keep: the person's yes to a proposal from the writer or the editor; it becomes a new version. */
import { notFound } from '../../../_lib/access.js';
import { keepChange } from '../../../_lib/story.js';
import { checkOrigin, json, requireUser } from '../../../_lib/session.js';

/**
 * @param {{ request: Request, env: import('../../../_lib/db.js').Env, params: { id?: string | string[] } }} context  The Pages Functions context.
 * @returns {Promise<Response>}  The entry with the proposal as its newest version, 400, 401, 403, 404, or 409 when the story changed since the proposal.
 */
export async function onRequestPost({ request, env, params }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const bad = checkOrigin(request);
  if (bad) return bad;
  const body = /** @type {Record<string, unknown>} */ (await request.json().catch(() => ({})));
  const result = await keepChange(env, user, String(params.id), body);
  if (result.ok) return json(result.entry);
  if (result.error === 'not_found') return notFound();
  return json({ error: result.error }, result.error === 'stale' ? 409 : 400);
}
