/**
 * A fixed-window call counter per client, kept in D1 (no new binding). The client address is never stored or
 * logged: the key is the SHA-256 of the route group and the address, and a row is deleted soon after its window.
 * If the table or the database is missing the limiter fails open, so a missing migration never locks anyone out.
 */
import { sha256Hex } from './crypto.js';

/** @typedef {import('./db.js').Env} Env */

export const LIMIT = 10;
export const WINDOW_SECONDS = 60;

/**
 * @param {Env} env  The Functions environment.
 * @returns {number}  The window length; RATE_LIMIT_WINDOW_SECONDS (1 to 3600) is for tests only.
 */
function windowSeconds(env) {
  const n = Number(env.RATE_LIMIT_WINDOW_SECONDS);
  return Number.isInteger(n) && n >= 1 && n <= 3600 ? n : WINDOW_SECONDS;
}

/**
 * Count one call. The 11th call in a window is refused.
 * @param {Env} env  The Functions environment.
 * @param {Request} request  The incoming request (only the Cloudflare client-address header is read).
 * @param {string} group  The route group being limited, such as "auth".
 * @returns {Promise<Response | null>}  A 429 with Retry-After when over the limit, otherwise null.
 */
export async function rateLimit(env, request, group) {
  if (!env.DB) return null;
  const win = windowSeconds(env);
  const now = Math.floor(Date.now() / 1000);
  try {
    const key = await sha256Hex(`${group}:${request.headers.get('CF-Connecting-IP') || 'unknown'}`);
    const row = await env.DB.prepare(
      `INSERT INTO rate_limits (key, window_start, count) VALUES (?1, ?2, 1)
       ON CONFLICT (key) DO UPDATE SET
         count = CASE WHEN window_start <= ?2 - ?3 THEN 1 ELSE count + 1 END,
         window_start = CASE WHEN window_start <= ?2 - ?3 THEN ?2 ELSE window_start END
       RETURNING count, window_start`,
    ).bind(key, now, win).first();
    if (!row) return null;
    if (row.count === 1) {
      await env.DB.prepare('DELETE FROM rate_limits WHERE window_start < ?').bind(now - 2 * win).run();
    }
    if (Number(row.count) <= LIMIT) return null;
    const wait = Math.max(1, Number(row.window_start) + win - now);
    return new Response(JSON.stringify({ error: 'rate_limited' }), {
      status: 429,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Retry-After': String(wait), 'Cache-Control': 'no-store' },
    });
  } catch {
    return null;
  }
}
