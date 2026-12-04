/** Small WebCrypto helpers: random tokens, SHA-256, base64url. No secret value is ever logged. */

/**
 * @param {Uint8Array} bytes  Raw bytes.
 * @returns {string}  URL-safe base64 without padding.
 */
export function b64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * @param {string} text  URL-safe base64 text.
 * @returns {Uint8Array}  The decoded bytes.
 */
export function fromB64url(text) {
  const padded = text.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(text.length / 4) * 4, '=');
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

/**
 * A random token of 256 bits.
 * @returns {string}  URL-safe text.
 */
export function randomToken() {
  return b64url(crypto.getRandomValues(new Uint8Array(32)));
}

/**
 * @param {string} text  Text to hash.
 * @returns {Promise<string>}  The SHA-256 digest as lowercase hex (what the database stores for tokens).
 */
export async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * @param {string} text  Text to hash.
 * @returns {Promise<string>}  The SHA-256 digest as URL-safe base64 (the PKCE S256 challenge form).
 */
export async function sha256B64url(text) {
  return b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));
}
