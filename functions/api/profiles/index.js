/** POST /api/profiles: a parent adds a child profile. Reading the list is GET /api/me. */
import { addChildProfile } from '../../_lib/profiles.js';
import { checkOrigin, json, requireUser } from '../../_lib/session.js';

/**
 * @param {{ request: Request, env: import('../../_lib/db.js').Env }} context  The Pages Functions context.
 * @returns {Promise<Response>}  The new profile (201), 400 for bad input, 409 at the profile limit, or 401/403.
 */
export async function onRequestPost({ request, env }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const bad = checkOrigin(request);
  if (bad) return bad;
  const body = /** @type {{ name?: unknown, birth_year?: unknown }} */ (await request.json().catch(() => ({})));
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const year = Number.isInteger(body.birth_year) ? Number(body.birth_year) : null;
  if (!name || name.length > 100 || (year !== null && (year < 1900 || year > new Date().getFullYear()))) return json({ error: 'bad_input' }, 400);
  const profile = await addChildProfile(env, user, name, year);
  return profile ? json(profile, 201) : json({ error: 'limit' }, 409);
}
