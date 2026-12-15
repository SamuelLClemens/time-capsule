/**
 * Removal of the person's record at the sign-in provider (B4-AUTH0-DELETE). A deleted account must not leave a
 * login behind at the provider. This uses the provider's Management API with its own machine-to-machine
 * application (client credentials), never the sign-in application's secret. No story or personal text is sent:
 * only the provider's own user id, which is already stored as `users.provider_sub`.
 */

/** @typedef {import('./db.js').Env} Env */

/**
 * @param {Env} env  The Functions environment.
 * @returns {boolean}  True when the Management API application is configured (all three values present).
 */
export function providerRemovalConfigured(env) {
  return Boolean(env.AUTH_ISSUER && env.AUTH_MGMT_CLIENT_ID && env.AUTH_MGMT_CLIENT_SECRET);
}

/**
 * Delete one user at the provider. A user the provider no longer has (404) counts as removed, so a repeated
 * call after a partial failure succeeds.
 * @param {Env} env  The Functions environment.
 * @param {string} providerSub  The provider's id for the person (`users.provider_sub`).
 * @returns {Promise<void>}  Resolves when the record is gone; throws when the provider refuses or fails.
 */
export async function removeProviderUser(env, providerSub) {
  const issuer = /** @type {string} */ (env.AUTH_ISSUER).replace(/\/+$/, '');
  const tokenRes = await fetch(`${issuer}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'client_credentials',
      client_id: env.AUTH_MGMT_CLIENT_ID,
      client_secret: env.AUTH_MGMT_CLIENT_SECRET,
      audience: `${issuer}/api/v2/`,
    }),
  });
  if (!tokenRes.ok) throw new Error('management token failed');
  const { access_token: token } = /** @type {{ access_token?: string }} */ (await tokenRes.json());
  if (!token) throw new Error('no management token');
  const res = await fetch(`${issuer}/api/v2/users/${encodeURIComponent(providerSub)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok && res.status !== 404) throw new Error('provider delete failed');
}
