/**
 * Erase the photos of one story (slice 9). Shared by the person's own delete for good (`purgeEntry`, access already
 * proved) and by the scheduled purge job (a system job, no person). It is separate from `media.js` so that
 * `entries.js` can use it without an import cycle.
 */

/** @typedef {import('./db.js').Env} Env */

/**
 * Erase every photo of one story, objects first and rows after. The caller has already proved access (the person's
 * own delete for good) or is the scheduled purge job. With photos on record and no bucket bound it throws, so
 * the story is kept for the next run rather than leaving objects behind.
 * @param {Env} env  The Functions environment.
 * @param {string} entryId  The story.
 * @param {number} [deletedBy]  Nothing is erased unless the story was deleted at or before this time (Unix seconds).
 * @returns {Promise<void>}
 */
export async function eraseEntryMedia(env, entryId, deletedBy = Number.MAX_SAFE_INTEGER) {
  const { results } = await /** @type {D1Database} */ (env.DB).prepare('SELECT m.r2_key FROM media m JOIN entries e ON e.id = m.entry_id WHERE m.entry_id = ? AND e.deleted_at IS NOT NULL AND e.deleted_at <= ?').bind(entryId, deletedBy).all();
  const keys = /** @type {{ r2_key: string }[]} */ (results ?? []).map((r) => r.r2_key);
  if (!keys.length) return;
  if (!env.MEDIA) throw new Error('no bucket bound');
  await env.MEDIA.delete(keys);
  await /** @type {D1Database} */ (env.DB).prepare('DELETE FROM media WHERE entry_id = ?').bind(entryId).run();
}
