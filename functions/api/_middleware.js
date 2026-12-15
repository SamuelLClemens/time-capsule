/**
 * Security headers for every answer under /api/. `site/_headers` covers static files only, so without this an
 * API answer carries none of them. The API sends JSON and redirects, never a page, so its policy allows nothing.
 * This file reads no data: it never touches `env` and never reads the request body.
 */

/** @type {Record<string, string>} */
const HEADERS = {
  'Content-Security-Policy': "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Strict-Transport-Security': 'max-age=15552000; includeSubDomains',
  'X-Robots-Tag': 'noindex',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

/**
 * @param {{ next: () => Promise<Response> }} context  The Pages Functions context.
 * @returns {Promise<Response>}  The endpoint's answer with the security headers set and caching off.
 */
export async function onRequest({ next }) {
  const answer = await next();
  const res = new Response(answer.body, answer);
  for (const [name, value] of Object.entries(HEADERS)) res.headers.set(name, value);
  res.headers.set('Cache-Control', 'no-store');
  res.headers.delete('Access-Control-Allow-Origin');
  return res;
}
