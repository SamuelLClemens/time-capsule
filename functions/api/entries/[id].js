/** GET, PATCH and DELETE /api/entries/:id. Someone else's entry, a deleted one and a missing one all answer 404. */
import { notFound } from '../../_lib/access.js';
import { cleanDate, cleanText, deleteEntry, getEntry, updateEntry } from '../../_lib/entries.js';
import { checkOrigin, json, requireUser } from '../../_lib/session.js';

/** @typedef {{ request: Request, env: import('../../_lib/db.js').Env, params: { id?: string | string[] } }} Context */

/**
 * @param {Context} context  The Pages Functions context.
 * @returns {Promise<Response>}  The entry with its full text, 401, or 404.
 */
export async function onRequestGet({ request, env, params }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const entry = await getEntry(env, user, String(params.id));
  return entry ? json(entry) : notFound();
}

/**
 * @param {Context} context  The Pages Functions context.
 * @returns {Promise<Response>}  The entry after the change (new text adds a version), 400, 401, 403, or 404.
 */
export async function onRequestPatch({ request, env, params }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const bad = checkOrigin(request);
  if (bad) return bad;
  const body = /** @type {Record<string, unknown>} */ (await request.json().catch(() => ({})));
  /** @type {{ text?: string, occurredAt?: string }} */
  const changes = {};
  if (body.text !== undefined) {
    const text = cleanText(body.text);
    if (text === null) return json({ error: 'bad_input' }, 400);
    changes.text = text;
  }
  if (body.occurred_at !== undefined) {
    const date = cleanDate(body.occurred_at);
    if (!date) return json({ error: 'bad_input' }, 400);
    changes.occurredAt = date;
  }
  if (changes.text === undefined && changes.occurredAt === undefined) return json({ error: 'bad_input' }, 400);
  const result = await updateEntry(env, user, String(params.id), changes);
  return result.ok ? json(result.entry) : notFound();
}

/**
 * @param {Context} context  The Pages Functions context.
 * @returns {Promise<Response>}  204 once the entry is deleted (it can be undone), 401, 403, or 404.
 */
export async function onRequestDelete({ request, env, params }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const bad = checkOrigin(request);
  if (bad) return bad;
  return (await deleteEntry(env, user, String(params.id))) ? json({ ok: true }) : notFound();
}
