/** POST /api/interviews/:id/turn: send the person's answer (or ask for the first question) and get the next step. */
import { notFound } from '../../../_lib/access.js';
import { getAiClient } from '../../../_lib/ai.js';
import { takeTurn } from '../../../_lib/interview.js';
import { checkOrigin, json, requireUser } from '../../../_lib/session.js';

/** The status for each refusal the turn can give. */
const STATUS = { bad_input: 400, consent_required: 400, ai_off: 503, unavailable: 503, allowance: 429, budget: 429, stopped: 409 };

/**
 * @param {{ request: Request, env: import('../../../_lib/db.js').Env, params: { id?: string | string[] } }} context  The Pages Functions context.
 * @returns {Promise<Response>}  { kind: 'question' | 'pause' | 'help', ... }, or 400, 401, 404, 409 (stopped), 429 (allowance or budget), 503 (AI off or unavailable).
 */
export async function onRequestPost({ request, env, params }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const bad = checkOrigin(request);
  if (bad) return bad;
  const body = /** @type {Record<string, unknown>} */ (await request.json().catch(() => ({})));
  const result = await takeTurn(env, user, String(params.id), body, getAiClient(env));
  if (result.ok) return json(result);
  if (result.error === 'not_found') return notFound();
  return json({ error: result.error }, STATUS[result.error]);
}
