/** GET /api/me: who is signed in and which profiles they may use. 401 when signed out. */
import { accessibleProfiles } from '../_lib/access.js';
import { json, requireUser } from '../_lib/session.js';

/**
 * @param {{ request: Request, env: import('../_lib/db.js').Env }} context  The Pages Functions context.
 * @returns {Promise<Response>}  The user and their profiles, or 401.
 */
export async function onRequestGet({ request, env }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  return json({ user: { id: user.id, email: user.email, locale: user.locale }, profiles: await accessibleProfiles(env, user) });
}
