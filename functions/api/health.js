/** GET /api/health: whether the database and the bucket answer. Holds no data, so it needs no sign-in. */
import { checkBucket, checkDatabase, schemaVersion } from '../_lib/db.js';
import { rateLimit } from '../_lib/ratelimit.js';

/**
 * @param {{ env: import('../_lib/db.js').Env, request: Request }} context  The Pages Functions context.
 * @returns {Promise<Response>}  JSON with `ok`, `db`, `bucket` and `schema`; 503 when either check fails; 429 over the limit.
 */
export async function onRequestGet({ env, request }) {
  const limited = await rateLimit(env, request, 'health');
  if (limited) return limited;
  const [db, bucket, schema] = await Promise.all([checkDatabase(env), checkBucket(env), schemaVersion(env)]);
  const ok = db === 'ok' && bucket === 'ok';
  return Response.json({ ok, db, bucket, schema }, { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
}

/**
 * HEAD /api/health: the same status as GET with no body, so `curl -I` works for a rollback check.
 * @param {{ env: import('../_lib/db.js').Env, request: Request }} context  The Pages Functions context.
 * @returns {Promise<Response>}  The GET answer's status and headers, empty body.
 */
export async function onRequestHead(context) {
  const res = await onRequestGet(context);
  return new Response(null, { status: res.status, headers: res.headers });
}
