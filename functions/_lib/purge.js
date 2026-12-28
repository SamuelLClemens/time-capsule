import { eraseEntryMedia } from './media_erase.js';

/**
 * @param {import('./db.js').Env} env  The environment.
 * @returns {D1Database}  The bound database (the Worker binds it; a missing binding fails loudly).
 */
function db(env) {
  if (!env.DB) throw new Error('no database bound');
  return env.DB;
}

/**
 * The 30-day deletion promise (docs/backup-plan.md, section 4b): a story deleted by the person (soft delete) is erased
 * for good, with every version, once it has been deleted for the retention period. The job records only the story id
 * and the time it was erased. It is called by the scheduled Worker in `workers/purge/`; the schedule is not part of
 * Pages. A story that was restored (deleted_at empty) is never touched.
 */

/** Days a deleted story stays restorable (owner decision "Keep 30 days", 2026-12-08). */
export const RETENTION_DAYS = 30;

/**
 * Erase every story whose deletion is at least `RETENTION_DAYS` old.
 * @param {import('./db.js').Env} env  The environment with the D1 binding `DB`.
 * @param {number} [nowSeconds]  The clock in seconds since 1970; the real clock by default.
 * @returns {Promise<{ erased: number }>}  How many stories were erased.
 */
export async function purgeExpired(env, nowSeconds = Math.floor(Date.now() / 1000)) {
  const cutoff = nowSeconds - RETENTION_DAYS * 86400;
  const rows = await db(env).prepare('SELECT id FROM entries WHERE deleted_at IS NOT NULL AND deleted_at <= ? LIMIT 500').bind(cutoff).all();
  const ids = /** @type {{ id: string }[]} */ (rows.results ?? []).map((r) => r.id);
  let erased = 0;
  for (const id of ids) {
    await eraseEntryMedia(env, id, cutoff); // photos first; a failure here keeps the story for the next run
    // Every step asks again whether the story is still deleted, as Undo may have arrived since the list was read.
    await db(env).batch([
      db(env).prepare('INSERT OR IGNORE INTO purge_log (entry_id, purged_at) SELECT id, ? FROM entries WHERE id = ? AND deleted_at IS NOT NULL AND deleted_at <= ?').bind(nowSeconds, id, cutoff),
      db(env).prepare('DELETE FROM entry_versions WHERE entry_id = ? AND EXISTS (SELECT 1 FROM entries WHERE id = ? AND deleted_at IS NOT NULL AND deleted_at <= ?)').bind(id, id, cutoff),
      db(env).prepare('DELETE FROM entries WHERE id = ? AND deleted_at IS NOT NULL AND deleted_at <= ?').bind(id, cutoff),
    ]);
    if (!(await db(env).prepare('SELECT 1 AS n FROM entries WHERE id = ?').bind(id).first())) erased += 1;
  }
  return { erased };
}
