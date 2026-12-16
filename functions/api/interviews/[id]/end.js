/** POST /api/interviews/:id/end: finish the interview and return the person's own answers, joined, to save as a story. */
import { notFound } from '../../../_lib/access.js';
import { endInterview } from '../../../_lib/interview.js';
import { checkOrigin, json, requireUser } from '../../../_lib/session.js';

/**
 * @param {{ request: Request, env: import('../../../_lib/db.js').Env, params: { id?: string | string[] } }} context  The Pages Functions context.
 * @returns {Promise<Response>}  { text }: the answers as the person gave them, 401, 403, or 404.
 */
export async function onRequestPost({ request, env, params }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const bad = checkOrigin(request);
  if (bad) return bad;
  const result = await endInterview(env, user, String(params.id));
  return result.ok ? json({ text: result.text }) : notFound();
}
