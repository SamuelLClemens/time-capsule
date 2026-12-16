/** POST /api/suggestions/:id: the person's answer to one point, a tapped choice or "skip". Only a choice that changes the story makes a new version. */
import { notFound } from '../../_lib/access.js';
import { answerSuggestion } from '../../_lib/suggestions.js';
import { checkOrigin, json, requireUser } from '../../_lib/session.js';

/**
 * @param {{ request: Request, env: import('../../_lib/db.js').Env, params: { id?: string | string[] } }} context  The Pages Functions context.
 * @returns {Promise<Response>}  { changed, text }, 400, 401, 403, 404, or 409 when the point was answered already or the story moved on.
 */
export async function onRequestPost({ request, env, params }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const bad = checkOrigin(request);
  if (bad) return bad;
  const body = /** @type {Record<string, unknown>} */ (await request.json().catch(() => ({})));
  const result = await answerSuggestion(env, user, String(params.id), body);
  if (result.ok) return json({ changed: result.changed, text: result.text });
  if (result.error === 'not_found') return notFound();
  return json({ error: result.error }, result.error === 'stale' ? 409 : 400);
}
