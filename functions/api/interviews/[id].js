/** GET /api/interviews/:id: the interview and its turns, so a reload resumes where the person was. */
import { notFound } from '../../_lib/access.js';
import { getInterview } from '../../_lib/interview.js';
import { json, requireUser } from '../../_lib/session.js';

/**
 * @param {{ request: Request, env: import('../../_lib/db.js').Env, params: { id?: string | string[] } }} context  The Pages Functions context.
 * @returns {Promise<Response>}  { interview, turns }, 401, or 404 (also for someone else's interview).
 */
export async function onRequestGet({ request, env, params }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const found = await getInterview(env, user, String(params.id));
  return found ? json(found) : notFound();
}
