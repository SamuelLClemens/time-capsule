/** GET /api/interviews (is the interviewer switched on?) and POST /api/interviews (start one). */
import { accessibleProfiles, notFound } from '../../_lib/access.js';
import { getAiClient } from '../../_lib/ai.js';
import { createInterview } from '../../_lib/interview.js';
import { checkOrigin, json, requireUser } from '../../_lib/session.js';

/**
 * @param {{ request: Request, env: import('../../_lib/db.js').Env }} context  The Pages Functions context.
 * @returns {Promise<Response>}  { available }: true only when the model call is switched on. Signed out answers `available: false` (200), so Home shows nothing and logs no error.
 */
export async function onRequestGet({ request, env }) {
  const user = await requireUser(env, request);
  // Signed out is a plain "no" (200), not a 401: Home asks before anyone signs in, and a 401 is a console error there.
  if (user instanceof Response) return json({ available: false });
  await accessibleProfiles(env, user);
  return json({ available: getAiClient(env) !== null });
}

/**
 * @param {{ request: Request, env: import('../../_lib/db.js').Env }} context  The Pages Functions context.
 * @returns {Promise<Response>}  The interview (201 new, 200 same id again), 400, 401, 403, or 404.
 */
export async function onRequestPost({ request, env }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const bad = checkOrigin(request);
  if (bad) return bad;
  const body = /** @type {Record<string, unknown>} */ (await request.json().catch(() => ({})));
  const profileId = body.profile_id == null ? (await accessibleProfiles(env, user))[0]?.id : body.profile_id;
  const trigger = /** @type {{ kind?: unknown, text?: unknown }} */ (body.trigger && typeof body.trigger === 'object' ? body.trigger : {});
  const result = await createInterview(env, user, { id: body.id, profileId, level: body.level, language: body.language, triggerKind: trigger.kind ?? 'none', triggerText: trigger.text ?? '' });
  if (!result.ok) return result.error === 'bad_input' ? json({ error: 'bad_input' }, 400) : notFound();
  return json(result.interview, result.created ? 201 : 200);
}
