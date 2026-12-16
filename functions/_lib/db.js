/** Database helpers shared by Pages Functions. Every other query goes through `canAccess` from slice 6. */

/**
 * @typedef {Object} Env
 * @property {D1Database} [DB]  The D1 database binding.
 * @property {R2Bucket} [MEDIA]  The private R2 bucket binding.
 * @property {string} [AUTH_ISSUER]  The sign-in provider's issuer URL (variable).
 * @property {string} [AUTH_CLIENT_ID]  The provider application's client id (variable).
 * @property {string} [AUTH_CLIENT_SECRET]  The provider application's client secret (secret).
 * @property {string} [AUTH_MGMT_CLIENT_ID]  Client id of the provider's Management API application, used only to delete a user (variable).
 * @property {string} [AUTH_MGMT_CLIENT_SECRET]  Its client secret (secret). Unset until the owner creates it.
 * @property {string} [AUTH_ALLOWLIST]  Permitted emails, comma separated (secret). Empty refuses everyone.
 * @property {string} [RATE_LIMIT_WINDOW_SECONDS]  Window length for the sign-in limiter; tests only, unset in Cloudflare.
 * @property {string} [ANTHROPIC_API_KEY]  The model key (secret). Unset until the owner supplies it; read only in _lib/ai.js.
 * @property {string} [AI_ENABLED]  "1" switches the interview's model call on; anything else keeps it off (variable).
 * @property {string} [INTERVIEW_MODEL]  Model id for the interview; a cheap current model when unset (variable).
 * @property {string} [INTERVIEW_MONTHLY_CALLS]  Model calls one person may use per month (variable; default in _lib/quota.js).
 * @property {string} [AI_GLOBAL_MONTHLY_CALLS]  Model calls for everyone per month: the budget cap (variable; default in _lib/quota.js).
 * @property {string} [DEV_TEST_SIGNIN]  "1" enables the test sign-in on localhost only; never set in Cloudflare.
 */

/**
 * Check that the database answers and holds the expected schema marker.
 * @param {Env} env  The Functions environment.
 * @returns {Promise<'ok' | 'not bound' | 'error'>}  A short status; error details are never returned.
 */
export async function checkDatabase(env) {
  if (!env.DB) return 'not bound';
  try {
    const row = await env.DB.prepare('SELECT value FROM app_meta WHERE key = ?').bind('schema').first();
    return row ? 'ok' : 'error';
  } catch {
    return 'error';
  }
}

/**
 * The number of the newest applied migration, so a deploy against a database that is behind is visible.
 * @param {import('../_lib/db.js').Env} env  The Functions environment.
 * @returns {Promise<string>}  Four digits such as "0004", or "unknown" when the table cannot be read.
 */
export async function schemaVersion(env) {
  if (!env.DB) return 'unknown';
  try {
    const row = await env.DB.prepare('SELECT name FROM d1_migrations ORDER BY id DESC LIMIT 1').first();
    const m = row && /^(\d{4})_/.exec(String(row.name));
    return m ? m[1] : 'unknown';
  } catch {
    return 'unknown';
  }
}

/**
 * Check that the private bucket answers a listing of at most one object.
 * @param {Env} env  The Functions environment.
 * @returns {Promise<'ok' | 'not bound' | 'error'>}  A short status; error details are never returned.
 */
export async function checkBucket(env) {
  if (!env.MEDIA) return 'not bound';
  try {
    await env.MEDIA.list({ limit: 1 });
    return 'ok';
  } catch {
    return 'error';
  }
}
