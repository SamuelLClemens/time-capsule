/**
 * Scheduled Worker for the 30-day deletion job (B4-PURGE). Pages Functions have no timer, so this small Worker runs once a
 * day and calls the shared job. It is deployed by the owner's yes only (docs/plan/data.md); until then nothing runs.
 */
import { purgeExpired } from '../../functions/_lib/purge.js';

export default {
  /**
   * @param {unknown} _event  The schedule event (unused).
   * @param {import('../../functions/_lib/db.js').Env} env  The Worker environment with the D1 binding `DB`.
   * @returns {Promise<void>}
   */
  async scheduled(_event, env) {
    const { erased } = await purgeExpired(env);
    console.log(`purge: ${erased} stories erased`); // a count only, never ids or words
  },
};
