/**
 * Monthly allowance per person and the global monthly budget cap for model calls (slice 10, docs/plan/costs.md).
 * Both are counters in D1 (`ai_usage`). Unlike the sign-in limiter this FAILS CLOSED: if the table or the database is
 * missing, nothing is allowed, so a missing migration can never mean unlimited spend. The numbers are starting
 * values; slice 24 sets them from measured beta costs. The counters hold no words, only counts.
 * Called only after the interview endpoint proved access with canAccess.
 */

/** @typedef {import('./db.js').Env} Env */
/** @typedef {import('./session.js').User} User */

/** Model calls one person may use per month (one call per question the model writes). */
export const DEFAULT_USER_CALLS = 300;
/** Model calls everyone together may use per month; the owner raises it in steps (docs/plan/costs.md). */
export const DEFAULT_GLOBAL_CALLS = 3000;

/**
 * @param {string | undefined} raw  A setting from the environment.
 * @param {number} fallback  The default.
 * @returns {number}  A whole number from 0 up, or the default when the setting is missing or not a number.
 */
function limit(raw, fallback) {
  const n = Number(raw);
  return raw !== undefined && raw !== '' && Number.isInteger(n) && n >= 0 ? n : fallback;
}

/**
 * @param {number} nowSeconds  Unix seconds.
 * @returns {string}  The month as "YYYY-MM" in UTC.
 */
export function period(nowSeconds) {
  return new Date(nowSeconds * 1000).toISOString().slice(0, 7);
}

/**
 * Count one call against the global cap and the person's allowance. Refuses at the limit; atomic per counter.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {number} [nowSeconds]  Unix seconds (tests pass a fixed moment).
 * @returns {Promise<{ ok: true } | { ok: false, reason: 'allowance' | 'budget' | 'unavailable' }>}
 */
export async function reserveCall(env, user, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!env.DB) return { ok: false, reason: 'unavailable' };
  const month = period(nowSeconds);
  const globalMax = limit(env.AI_GLOBAL_MONTHLY_CALLS, DEFAULT_GLOBAL_CALLS);
  const userMax = limit(env.INTERVIEW_MONTHLY_CALLS, DEFAULT_USER_CALLS);
  try {
    if (globalMax < 1) return { ok: false, reason: 'budget' };
    const g = await env.DB.prepare('INSERT INTO ai_usage (scope, period, calls) VALUES (?1, ?2, 1) ON CONFLICT (scope, period) DO UPDATE SET calls = calls + 1 WHERE calls < ?3 RETURNING calls').bind('global', month, globalMax).first();
    if (!g) return { ok: false, reason: 'budget' };
    const u = userMax < 1 ? null : await env.DB.prepare('INSERT INTO ai_usage (scope, period, calls) VALUES (?1, ?2, 1) ON CONFLICT (scope, period) DO UPDATE SET calls = calls + 1 WHERE calls < ?3 RETURNING calls').bind(`u:${user.id}`, month, userMax).first();
    if (!u) {
      await env.DB.prepare('UPDATE ai_usage SET calls = calls - 1 WHERE scope = ?1 AND period = ?2 AND calls > 0').bind('global', month).run();
      return { ok: false, reason: 'allowance' };
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}

/**
 * Give one call back after the model call failed, so a failure never costs the person or the budget.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {number} [nowSeconds]  Unix seconds.
 * @returns {Promise<void>}
 */
export async function refundCall(env, user, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!env.DB) return;
  const month = period(nowSeconds);
  try {
    await env.DB.prepare('UPDATE ai_usage SET calls = calls - 1 WHERE scope = ?1 AND period = ?2 AND calls > 0').bind('global', month).run();
    await env.DB.prepare('UPDATE ai_usage SET calls = calls - 1 WHERE scope = ?1 AND period = ?2 AND calls > 0').bind(`u:${user.id}`, month).run();
  } catch {
    /* a failed refund only costs one call */
  }
}
