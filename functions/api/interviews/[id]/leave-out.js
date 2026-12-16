/** POST /api/interviews/:id/leave-out: delete one answer (and its recording) so it is never used again. */
import { notFound } from '../../../_lib/access.js';
import { leaveOut } from '../../../_lib/interview.js';
import { checkOrigin, json, requireUser } from '../../../_lib/session.js';

/**
 * @param {{ request: Request, env: import('../../../_lib/db.js').Env, params: { id?: string | string[] } }} context  The Pages Functions context.
 * @returns {Promise<Response>}  { ok: true }, 401, 403, 404, or 503 when a recording could not be removed (the answer is then kept).
 */
export async function onRequestPost({ request, env, params }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const bad = checkOrigin(request);
  if (bad) return bad;
  const body = /** @type {{ turn_id?: unknown }} */ (await request.json().catch(() => ({})));
  const result = await leaveOut(env, user, String(params.id), body.turn_id);
  if (result.ok) return json({ ok: true });
  return result.error === 'unavailable' ? json({ error: 'unavailable' }, 503) : notFound();
}
