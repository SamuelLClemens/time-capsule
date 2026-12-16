/** POST /api/write: propose a story from an entry's text or from an interview's answers. Saves nothing: the person keeps or undoes the proposal. */
import { notFound } from '../_lib/access.js';
import { getAiClient } from '../_lib/ai.js';
import { writeStory } from '../_lib/story.js';
import { checkOrigin, json, requireUser } from '../_lib/session.js';

/** The status for each refusal. */
const STATUS = { bad_input: 400, consent_required: 400, too_short: 400, ai_off: 503, unavailable: 503, allowance: 429, budget: 429, stale: 409 };

/**
 * @param {{ request: Request, env: import('../_lib/db.js').Env }} context  The Pages Functions context.
 * @returns {Promise<Response>}  { kind: 'proposal' | 'ask' | 'help' | 'declined', ... } (nothing is saved), or 400, 401, 403, 404, 429 (allowance or budget), 503 (AI off or unavailable).
 */
export async function onRequestPost({ request, env }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const bad = checkOrigin(request);
  if (bad) return bad;
  const body = /** @type {Record<string, unknown>} */ (await request.json().catch(() => ({})));
  const result = await writeStory(env, user, body, getAiClient(env));
  if (result.ok) return json(result);
  if (result.error === 'not_found') return notFound();
  return json({ error: result.error }, STATUS[result.error]);
}
