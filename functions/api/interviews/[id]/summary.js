/** POST (make the note for a finished interview), DELETE (delete it) and PUT (undo a delete) on /api/interviews/:id/summary. */
import { notFound } from '../../../_lib/access.js';
import { getAiClient } from '../../../_lib/ai.js';
import { deleteSummary, makeSummary, restoreSummary } from '../../../_lib/interview_summary.js';
import { checkOrigin, json, requireUser } from '../../../_lib/session.js';

/** The status for each refusal. */
const STATUS = { bad_input: 400, consent_required: 400, too_short: 400, ai_off: 503, unavailable: 503, allowance: 429, budget: 429, stale: 409 };

/**
 * @param {{ request: Request, env: import('../../../_lib/db.js').Env, params: { id?: string | string[] } }} context  The Pages Functions context.
 * @returns {Promise<Response>}  { kind: 'saved' | 'exists', summary } or { kind: 'deleted' | 'none' | 'declined' }, or 400, 401, 403, 404, 429, 503.
 */
export async function onRequestPost({ request, env, params }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const bad = checkOrigin(request);
  if (bad) return bad;
  const body = /** @type {Record<string, unknown>} */ (await request.json().catch(() => ({})));
  const result = await makeSummary(env, user, String(params.id), body, getAiClient(env));
  if (result.ok) return json(result);
  if (result.error === 'not_found') return notFound();
  return json({ error: result.error }, STATUS[result.error]);
}

/**
 * @param {{ request: Request, env: import('../../../_lib/db.js').Env, params: { id?: string | string[] } }} context  The Pages Functions context.
 * @returns {Promise<Response>}  { ok: true }, or 401, 403, 404.
 */
export async function onRequestDelete({ request, env, params }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const bad = checkOrigin(request);
  if (bad) return bad;
  const result = await deleteSummary(env, user, String(params.id));
  return result.ok ? json({ ok: true }) : notFound();
}

/**
 * @param {{ request: Request, env: import('../../../_lib/db.js').Env, params: { id?: string | string[] } }} context  The Pages Functions context.
 * @returns {Promise<Response>}  { ok: true }, 400, 401, 403, or 404.
 */
export async function onRequestPut({ request, env, params }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const bad = checkOrigin(request);
  if (bad) return bad;
  const body = /** @type {Record<string, unknown>} */ (await request.json().catch(() => ({})));
  const result = await restoreSummary(env, user, String(params.id), body);
  if (result.ok) return json({ ok: true });
  return result.error === 'bad_input' ? json({ error: 'bad_input' }, 400) : notFound();
}
