/** GET /api/entries/:id/versions (every version, newest first) and POST (restore one as a new version). */
import { notFound } from '../../../_lib/access.js';
import { listVersions, restoreVersion } from '../../../_lib/entries.js';
import { checkOrigin, json, requireUser } from '../../../_lib/session.js';

/** @typedef {{ request: Request, env: import('../../../_lib/db.js').Env, params: { id?: string | string[] } }} Context */

/**
 * @param {Context} context  The Pages Functions context.
 * @returns {Promise<Response>}  The versions, 401, or 404.
 */
export async function onRequestGet({ request, env, params }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const versions = await listVersions(env, user, String(params.id));
  return versions ? json({ versions }) : notFound();
}

/**
 * @param {Context} context  The Pages Functions context.
 * @returns {Promise<Response>}  The entry with the old text restored as the newest version, 400, 401, 403, or 404.
 */
export async function onRequestPost({ request, env, params }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const bad = checkOrigin(request);
  if (bad) return bad;
  const body = /** @type {{ n?: unknown }} */ (await request.json().catch(() => ({})));
  if (!Number.isInteger(body.n) || Number(body.n) < 1) return json({ error: 'bad_input' }, 400);
  const result = await restoreVersion(env, user, String(params.id), Number(body.n));
  return result.ok ? json(result.entry) : notFound();
}
