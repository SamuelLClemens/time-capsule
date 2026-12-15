/**
 * POST /api/account/delete: remove the signed-in person's account and all their data for good. The body must be
 * exactly `{ "confirm": "delete" }`, so a stray or forged call does nothing. There is no id in the request: it
 * can only ever delete the caller's own account.
 */
import { accessibleProfiles } from '../../_lib/access.js';
import { deleteAccount } from '../../_lib/account.js';
import { rateLimit } from '../../_lib/ratelimit.js';
import { checkOrigin, json, requireUser, setCookie } from '../../_lib/session.js';

/**
 * @param {{ request: Request, env: import('../../_lib/db.js').Env }} context  The Pages Functions context.
 * @returns {Promise<Response>}  `{ ok: true, provider }` (what happened at the sign-in provider) and a cookie that clears the session; 400, 401, 403, 429 or 500.
 */
export async function onRequestPost({ request, env }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const bad = checkOrigin(request);
  if (bad) return bad;
  const limited = await rateLimit(env, request, 'account');
  if (limited) return limited;
  const body = /** @type {{ confirm?: unknown }} */ (await request.json().catch(() => ({})));
  if (body.confirm !== 'delete') return json({ error: 'bad_input' }, 400);
  let provider;
  try {
    provider = await deleteAccount(env, user, await accessibleProfiles(env, user));
  } catch {
    return json({ error: 'delete_failed' }, 500);
  }
  const res = json({ ok: true, provider });
  res.headers.append('Set-Cookie', setCookie(request, 'session', '', 0));
  return res;
}
