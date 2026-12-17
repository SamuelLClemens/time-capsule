/** GET /api/entries?profile=ID&collection=ID&limit=&offset= (the timeline, or one collection) and POST /api/entries (create). */
import { accessibleProfiles, notFound } from '../../_lib/access.js';
import { cleanCoords, cleanDate, cleanId, cleanNotedAt, cleanPlace, cleanText, createEntry, listEntries } from '../../_lib/entries.js';
import { checkOrigin, json, requireUser } from '../../_lib/session.js';

/**
 * @param {{ request: Request, env: import('../../_lib/db.js').Env }} context  The Pages Functions context.
 * @returns {Promise<Response>}  The entries newest first, 400 for bad paging, 401, or 404 for a profile that is not theirs.
 */
export async function onRequestGet({ request, env }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const url = new URL(request.url);
  const limit = Number(url.searchParams.get('limit') ?? 50);
  const offset = Number(url.searchParams.get('offset') ?? 0);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(offset) || offset < 0) return json({ error: 'bad_input' }, 400);
  const profileId = url.searchParams.get('profile') || (await accessibleProfiles(env, user))[0]?.id;
  if (!profileId) return notFound();
  const asked = url.searchParams.get('collection');
  const collection = asked === null ? null : cleanId(asked);
  if (asked !== null && !collection) return json({ error: 'bad_input' }, 400);
  const entries = await listEntries(env, user, profileId, limit, offset, collection);
  return entries ? json({ entries }) : notFound();
}

/**
 * @param {{ request: Request, env: import('../../_lib/db.js').Env }} context  The Pages Functions context.
 * @returns {Promise<Response>}  The entry (201 new, 200 when the same id was already saved), 400, 401, 403, 404 (also for an id that is someone else's, exactly like a missing one), or 409 only when the id is the caller's own but names another of their profiles.
 */
export async function onRequestPost({ request, env }) {
  const user = await requireUser(env, request);
  if (user instanceof Response) return user;
  const bad = checkOrigin(request);
  if (bad) return bad;
  const body = /** @type {Record<string, unknown>} */ (await request.json().catch(() => ({})));
  const id = cleanId(body.id);
  const text = cleanText(body.text);
  const occurredAt = cleanDate(body.occurred_at);
  const collection = body.collection_id == null ? null : cleanId(body.collection_id);
  const profile = body.profile_id == null ? (await accessibleProfiles(env, user))[0]?.id : body.profile_id;
  const language = typeof body.language === 'string' && /^[a-z]{2,3}$/.test(body.language) ? body.language : user.locale;
  const coords = cleanCoords(body.lat, body.lng);
  const place = cleanPlace(body.place);
  if (!id || text === null || !occurredAt || (body.collection_id != null && !collection) || typeof profile !== 'string' || coords === false || place === false) return json({ error: 'bad_input' }, 400);
  // A place name without coordinates is allowed (typed by the person); neither is stored unless the person sent it.
  const result = await createEntry(env, user, {
    id, profileId: profile, collectionId: collection, occurredAt, text, language,
    lat: coords ? coords.lat : null, lng: coords ? coords.lng : null, place, notedAt: cleanNotedAt(body.noted_at, Math.floor(Date.now() / 1000)),
  });
  if (!result.ok) return result.error === 'conflict' ? json({ error: 'conflict' }, 409) : notFound();
  return json(result.entry, result.created ? 201 : 200);
}
