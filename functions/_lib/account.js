/**
 * The person's own data as a whole: the export (one zip) and the hard delete of the account (B4-P8).
 * Nothing here takes a profile id, a user id or a storage key from the client. The owned profiles come from
 * `accessibleProfiles` and each one passes `canAccess`; every other query is scoped by `profiles.user_id`, so a
 * row of another person can never be reached, however an id is chosen. Not in LIB_PLUMBING on purpose.
 */
import { canAccess } from './access.js';
import { providerRemovalConfigured, removeProviderUser } from './provider.js';
import { makeZip } from './zip.js';

/** @typedef {import('./db.js').Env} Env */
/** @typedef {import('./session.js').User} User */
/** @typedef {import('./access.js').Profile} Profile */

/** Media beyond this many bytes in total is listed in the zip but not copied (a Worker has limited memory). */
export const MEDIA_CAP_BYTES = 40 * 1024 * 1024;
/** Only keys of this shape are ever copied into the zip (ids and file names, no story text). */
const SAFE_KEY = /^p\/[A-Za-z0-9_-]+\/[A-Za-z0-9_./-]+$/;

/**
 * @param {Env} env  The Functions environment.
 * @returns {D1Database}  The database.
 */
function db(env) {
  return /** @type {D1Database} */ (env.DB);
}

/**
 * Keep only the profiles that pass canAccess (a second, independent check on the list the endpoint fetched).
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {Profile[]} candidates  The profiles from `accessibleProfiles`.
 * @returns {Promise<Profile[]>}  The profiles that passed.
 */
async function ownedProfiles(env, user, candidates) {
  /** @type {Profile[]} */
  const out = [];
  for (const profile of candidates) {
    if (await canAccess(env, user, 'profile', profile.id, 'read')) out.push(profile);
  }
  return out;
}

/**
 * Every R2 key under the private prefix of one owned profile (`p/<profileId>/`), following the listing cursor.
 * @param {Env} env  The Functions environment.
 * @param {string} profileId  A profile that already passed canAccess.
 * @returns {Promise<{ key: string, size: number }[]>}  The objects.
 */
async function listMedia(env, profileId) {
  if (!env.MEDIA) return [];
  /** @type {{ key: string, size: number }[]} */
  const found = [];
  let cursor;
  do {
    const page = await env.MEDIA.list({ prefix: `p/${profileId}/`, cursor });
    for (const o of page.objects) found.push({ key: o.key, size: o.size });
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return found;
}

/**
 * @param {string} text  Text for a file in the zip.
 * @returns {Uint8Array}  Its UTF-8 bytes.
 */
function utf8(text) {
  return new TextEncoder().encode(text);
}

/**
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {Profile[]} candidates  The caller's profiles from `accessibleProfiles`.
 * @returns {Promise<Uint8Array>}  A zip of everything stored for this user and nobody else: account.json (the
 *   whole data), stories.txt (the same stories to read), the media files, and a README. Sessions, sign-in
 *   attempts and rate-limit counters are not part of it: they hold no story, only security markers.
 */
export async function buildExport(env, user, candidates) {
  const profiles = await ownedProfiles(env, user, candidates);
  const account = await db(env).prepare('SELECT email, provider, provider_sub, locale, created_at FROM users WHERE id = ?').bind(user.id).first();
  const { results: collections } = await db(env).prepare(
    'SELECT c.id, c.profile_id, c.type, c.title, c.created_at FROM collections c JOIN profiles p ON p.id = c.profile_id WHERE p.user_id = ? ORDER BY c.created_at, c.id',
  ).bind(user.id).all();
  const { results: entries } = await db(env).prepare(
    'SELECT e.id, e.profile_id, e.collection_id, e.kind, e.occurred_at, e.text, e.language, e.lat, e.lng, e.place, e.deleted_at, e.created_at, e.updated_at '
    + 'FROM entries e JOIN profiles p ON p.id = e.profile_id WHERE p.user_id = ? ORDER BY e.occurred_at, e.created_at, e.id',
  ).bind(user.id).all();
  const { results: versions } = await db(env).prepare(
    'SELECT v.entry_id, v.n, v.text, v.made_by, v.saved_by, v.created_at '
    + 'FROM entry_versions v JOIN entries e ON e.id = v.entry_id JOIN profiles p ON p.id = e.profile_id WHERE p.user_id = ? ORDER BY v.entry_id, v.n',
  ).bind(user.id).all();

  // The short interview notes (column `summary`, migration 0008) belong in the export; until 0008 is live the export still works without them.
  /** @type {unknown[]} */
  let interviews;
  try {
    ({ results: interviews } = await db(env).prepare(
      'SELECT i.id, i.profile_id, i.language, i.level, i.trigger_kind, i.trigger_text, i.status, i.summary, i.created_at FROM interviews i JOIN profiles p ON p.id = i.profile_id WHERE p.user_id = ? ORDER BY i.created_at, i.id',
    ).bind(user.id).all());
  } catch {
    ({ results: interviews } = await db(env).prepare(
      'SELECT i.id, i.profile_id, i.language, i.level, i.trigger_kind, i.trigger_text, i.status, i.created_at FROM interviews i JOIN profiles p ON p.id = i.profile_id WHERE p.user_id = ? ORDER BY i.created_at, i.id',
    ).bind(user.id).all());
  }
  const { results: turns } = await db(env).prepare(
    'SELECT t.interview_id, t.n, t.role, t.kind, t.text, t.created_at FROM turns t JOIN interviews i ON i.id = t.interview_id JOIN profiles p ON p.id = i.profile_id WHERE p.user_id = ? ORDER BY t.interview_id, t.n',
  ).bind(user.id).all();

  // Points the AI asked about a story (slice 11). Older databases lack the table: then there is nothing to export.
  /** @type {unknown[]} */
  let suggestions = [];
  try {
    ({ results: suggestions } = await db(env).prepare(
      'SELECT s.id, s.entry_id, s.kind, s.question, s.choices, s.status, s.created_at FROM suggestions s JOIN entries e ON e.id = s.entry_id JOIN profiles p ON p.id = e.profile_id WHERE p.user_id = ? ORDER BY s.entry_id, s.created_at, s.id',
    ).bind(user.id).all());
  } catch {
    suggestions = [];
  }

  const { results: photos } = await db(env).prepare(
    'SELECT m.id, m.entry_id, m.kind, m.r2_key, m.bytes, m.width, m.height, m.taken_at, m.lat, m.lng, m.created_at FROM media m JOIN profiles p ON p.id = m.profile_id WHERE p.user_id = ? ORDER BY m.created_at, m.id',
  ).bind(user.id).all();

  /** @type {{ name: string, data: Uint8Array }[]} */
  const files = [];
  /** @type {{ key: string, size: number, included: boolean }[]} */
  const media = [];
  let copied = 0;
  for (const profile of profiles) {
    for (const object of await listMedia(env, profile.id)) {
      const fits = SAFE_KEY.test(object.key) && copied + object.size <= MEDIA_CAP_BYTES;
      media.push({ key: object.key, size: object.size, included: fits });
      if (!fits) continue;
      const body = await /** @type {R2Bucket} */ (env.MEDIA).get(object.key);
      if (!body) continue;
      files.push({ name: `media/${object.key.slice(2)}`, data: new Uint8Array(await body.arrayBuffer()) });
      copied += object.size;
    }
  }

  const exportedAt = Math.floor(Date.now() / 1000);
  const data = { exported_at: exportedAt, account, profiles, collections, entries, entry_versions: versions, interviews, interview_turns: turns, suggestions, photos, media };
  const lines = [];
  for (const profile of profiles) {
    lines.push(`== ${profile.name || '(no name)'} ==`, '');
    for (const e of /** @type {any[]} */ (entries).filter((x) => x.profile_id === profile.id)) {
      lines.push(`${e.occurred_at}${e.deleted_at ? '  [deleted, still stored]' : ''}`, String(e.text), '');
    }
  }
  const readme = [
    'This is everything be4now stores for your account, made on request.',
    '',
    'account.json  all of it as data: your account, profiles, collections, stories, every saved version, the interview notes, the points the writer asked you to confirm, and a list of media files.',
    'stories.txt   your stories to read, by profile, oldest event first. A story you deleted but can still undo is marked.',
    'media/        your photos and recordings, if any.',
    '',
    'Not included: sign-in sessions and short-lived security counters. They hold no story.',
  ].join('\n');
  files.unshift(
    { name: 'README.txt', data: utf8(readme) },
    { name: 'account.json', data: utf8(JSON.stringify(data, null, 2)) },
    { name: 'stories.txt', data: utf8(lines.join('\n')) },
  );
  return makeZip(files);
}

/**
 * Delete every object under the user's own profile prefixes. Runs before the database rows go, so a failure here
 * leaves the rows in place and the same call can be repeated.
 * @param {Env} env  The Functions environment.
 * @param {Profile[]} profiles  Profiles that passed canAccess.
 * @returns {Promise<void>}
 */
async function deleteMedia(env, profiles) {
  if (!env.MEDIA) return;
  for (const profile of profiles) {
    const keys = (await listMedia(env, profile.id)).map((o) => o.key);
    for (let i = 0; i < keys.length; i += 1000) await env.MEDIA.delete(keys.slice(i, i + 1000));
  }
}

/**
 * Delete the account and everything stored for it: media objects, versions, entries, collections, profiles,
 * sessions and the user row, in one database step (all or nothing; photo rows included, their objects go with the media prefix first). Explicit deletes, not cascade.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {Profile[]} candidates  The caller's profiles from `accessibleProfiles`.
 * @returns {Promise<'removed' | 'not_configured' | 'not_applicable'>}  What happened at the sign-in provider. The
 *   provider record goes after the media and before the database rows: a failure there throws with the user row
 *   still in place, so the same call can be repeated; a user the provider no longer has counts as removed.
 */
export async function deleteAccount(env, user, candidates) {
  const profiles = await ownedProfiles(env, user, candidates);
  await deleteMedia(env, profiles);
  const account = await db(env).prepare('SELECT provider, provider_sub FROM users WHERE id = ?').bind(user.id).first();
  /** @type {'removed' | 'not_configured' | 'not_applicable'} */
  let provider = 'not_applicable';
  if (account && account.provider === 'oidc' && account.provider_sub) {
    if (providerRemovalConfigured(env)) {
      await removeProviderUser(env, String(account.provider_sub));
      provider = 'removed';
    } else {
      provider = 'not_configured';
    }
  }
  // SQL stays a fixed string (the api_access guard); the user's profiles are always `profiles WHERE user_id = ?`.
  await db(env).batch([
    db(env).prepare('DELETE FROM entry_versions WHERE entry_id IN (SELECT e.id FROM entries e WHERE e.profile_id IN (SELECT id FROM profiles WHERE user_id = ?1) OR e.collection_id IN (SELECT c.id FROM collections c WHERE c.profile_id IN (SELECT id FROM profiles WHERE user_id = ?1)))').bind(user.id),
    db(env).prepare('DELETE FROM suggestions WHERE entry_id IN (SELECT e.id FROM entries e WHERE e.profile_id IN (SELECT id FROM profiles WHERE user_id = ?1) OR e.collection_id IN (SELECT c.id FROM collections c WHERE c.profile_id IN (SELECT id FROM profiles WHERE user_id = ?1)))').bind(user.id),
    db(env).prepare('DELETE FROM turns WHERE interview_id IN (SELECT i.id FROM interviews i WHERE i.profile_id IN (SELECT id FROM profiles WHERE user_id = ?1))').bind(user.id),
    db(env).prepare('DELETE FROM interviews WHERE profile_id IN (SELECT id FROM profiles WHERE user_id = ?1)').bind(user.id),
    db(env).prepare("DELETE FROM ai_usage WHERE scope = 'u:' || ?1").bind(user.id),
    db(env).prepare('DELETE FROM media WHERE profile_id IN (SELECT id FROM profiles WHERE user_id = ?1)').bind(user.id),
    db(env).prepare('DELETE FROM entries WHERE profile_id IN (SELECT id FROM profiles WHERE user_id = ?1) OR collection_id IN (SELECT c.id FROM collections c WHERE c.profile_id IN (SELECT id FROM profiles WHERE user_id = ?1))').bind(user.id),
    db(env).prepare('DELETE FROM collections WHERE profile_id IN (SELECT id FROM profiles WHERE user_id = ?1)').bind(user.id),
    db(env).prepare('DELETE FROM profiles WHERE user_id = ?1').bind(user.id),
    db(env).prepare('DELETE FROM sessions WHERE user_id = ?1').bind(user.id),
    db(env).prepare('DELETE FROM users WHERE id = ?1').bind(user.id),
  ]);
  return provider;
}
