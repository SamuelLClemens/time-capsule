/** POST /api/account/export: everything the signed-in person stored, as one zip. Only their own data, never a parameter. */
import { accessibleProfiles } from '../../_lib/access.js';
import { buildExport } from '../../_lib/account.js';
import { rateLimit } from '../../_lib/ratelimit.js';
import { checkOrigin, json, requireUser } from '../../_lib/session.js';

/**
 * @param {{ request: Request, env: import('../../_lib/db.js').Env }} context  The Pages Functions context.
 * @returns {Promise<Response>}  The zip as a download, 401, 403 or 429.
 */
export async function onRequestPost({ request, env }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const bad = checkOrigin(request);
  if (bad) return bad;
  const limited = await rateLimit(env, request, 'account');
  if (limited) return limited;
  try {
    const zip = await buildExport(env, user, await accessibleProfiles(env, user));
    return new Response(zip, {
      status: 200,
      headers: { 'Content-Type': 'application/zip', 'Content-Disposition': 'attachment; filename="be4now-export.zip"', 'Cache-Control': 'no-store' },
    });
  } catch {
    return json({ error: 'export_failed' }, 500);
  }
}
