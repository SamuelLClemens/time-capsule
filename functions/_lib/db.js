/** Database helpers shared by Pages Functions. Every other query goes through `canAccess` from slice 6. */

/**
 * @typedef {Object} Env
 * @property {D1Database} [DB]  The D1 database binding.
 * @property {R2Bucket} [MEDIA]  The private R2 bucket binding.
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
