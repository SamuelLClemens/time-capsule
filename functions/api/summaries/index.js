/** GET /api/summaries: the notes the person can read, one per finished interview (newest first). Never shared with a circle. */
import { accessibleProfiles } from '../../_lib/access.js';
import { listSummaries } from '../../_lib/interview_summary.js';
import { json, requireUser } from '../../_lib/session.js';

/**
 * @param {{ request: Request, env: import('../../_lib/db.js').Env }} context  The Pages Functions context.
 * @returns {Promise<Response>}  { summaries: [{ id, created_at, summary }] } of the person's own profiles, or 401.
 */
export async function onRequestGet({ request, env }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  await accessibleProfiles(env, user);
  return json({ summaries: await listSummaries(env, user) });
}
