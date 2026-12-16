/** GET /api/suggestions?entry_id=... (the next point to confirm for a story) and POST /api/suggestions (ask for points to confirm). */
import { notFound } from '../../_lib/access.js';
import { getAiClient } from '../../_lib/ai.js';
import { makeSuggestions, nextSuggestion } from '../../_lib/suggestions.js';
import { checkOrigin, json, requireUser } from '../../_lib/session.js';

/** The status for each refusal. */
const STATUS = { bad_input: 400, consent_required: 400, too_short: 400, ai_off: 503, unavailable: 503, allowance: 429, budget: 429, stale: 409 };

/**
 * @param {{ request: Request, env: import('../../_lib/db.js').Env }} context  The Pages Functions context.
 * @returns {Promise<Response>}  { point } (null when none is left; other stories it mentions are looked up fresh and only readable ones are named), or 401, 404.
 */
export async function onRequestGet({ request, env }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const result = await nextSuggestion(env, user, String(new URL(request.url).searchParams.get('entry_id') ?? ''));
  return result ? json(result) : notFound();
}

/**
 * @param {{ request: Request, env: import('../../_lib/db.js').Env }} context  The Pages Functions context.
 * @returns {Promise<Response>}  { kind: 'points' | 'none' | 'declined' | 'help', count? } (nothing in the story changes), or 400, 401, 403, 404, 429, 503.
 */
export async function onRequestPost({ request, env }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const bad = checkOrigin(request);
  if (bad) return bad;
  const body = /** @type {Record<string, unknown>} */ (await request.json().catch(() => ({})));
  const result = await makeSuggestions(env, user, body, getAiClient(env));
  if (result.ok) return json(result);
  if (result.error === 'not_found') return notFound();
  return json({ error: result.error }, STATUS[result.error]);
}
