/** GET /api/health: whether the database and the bucket answer. Holds no data, so it needs no sign-in. */
import { checkBucket, checkDatabase } from '../_lib/db.js';

/**
 * @param {{ env: import('../_lib/db.js').Env }} context  The Pages Functions context.
 * @returns {Promise<Response>}  JSON with `ok`, `db` and `bucket`; status 503 when either is not ok.
 */
export async function onRequestGet({ env }) {
  const [db, bucket] = await Promise.all([checkDatabase(env), checkBucket(env)]);
  const ok = db === 'ok' && bucket === 'ok';
  return Response.json({ ok, db, bucket }, { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
}
