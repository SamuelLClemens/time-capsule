/** Is online sign-in switched on? One shared question, answered once per page load, so every screen tells the same truth. */

/** @type {Promise<boolean> | null} */
let asked = null;

/**
 * Ask the server whether sign-in is switched on. Unknown (an old server, no answer) counts as on, so a working
 * sign-in is never hidden by a failed question.
 * @returns {Promise<boolean>}  False only when the server says sign-in is off.
 */
export function signInAvailable() {
  if (!asked) {
    asked = fetch('/api/auth/status', { headers: { Accept: 'application/json' } })
      .then(async (res) => !(res.ok && (await res.json()).available === false))
      .catch(() => true);
  }
  return asked;
}
