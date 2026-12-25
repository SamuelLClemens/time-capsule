/**
 * Keep the screen on while the microphone listens (Screen Wake Lock). Whoever listens holds the keeper and lets
 * go when the person stops. The browser drops the lock when the app is hidden, so it is taken again on return.
 * A device that cannot do it is reported to the holder, which says so in plain words.
 */

/**
 * @typedef {Object} Keeper
 * @property {(who: object, onBlocked: (blocked: boolean) => void) => void} hold  Keep the screen on for `who`.
 *   `onBlocked(true)` means this device will not, `onBlocked(false)` that it does.
 * @property {(who: object) => void} release  `who` no longer needs the screen on.
 */

/**
 * An iPhone or iPad Home Screen app before 18.4 accepts the request and lets the screen sleep anyway
 * (WebKit bug 254545), so it counts as unable.
 * @param {any} nav
 * @returns {boolean}
 */
function silentlyFails(nav) {
  if (nav.standalone !== true) return false;
  const version = /OS (\d+)_(\d+)/.exec(nav.userAgent || '');
  return !!version && (Number(version[1]) < 18 || (Number(version[1]) === 18 && Number(version[2]) < 4));
}

/**
 * @param {any} [win]  The window (replaced in tests).
 * @returns {Keeper}
 */
export function createKeeper(win = globalThis) {
  /** @type {Map<object, (blocked: boolean) => void>} */
  const holders = new Map();
  /** @type {any} */
  let sentinel = null;
  let pending = false;

  const visible = () => win.document?.visibilityState !== 'hidden';
  const tell = (/** @type {boolean} */ blocked) => { for (const f of holders.values()) f(blocked); };
  const drop = () => {
    const held = sentinel;
    sentinel = null;
    held?.release().catch(() => { /* already released */ });
  };

  const take = async () => {
    if (pending || sentinel || !holders.size || !visible()) return;
    const nav = win.navigator;
    if (!nav?.wakeLock || silentlyFails(nav)) { tell(true); return; }
    pending = true;
    try {
      const got = await nav.wakeLock.request('screen');
      sentinel = got;
      got.addEventListener('release', () => {
        if (sentinel !== got) return;
        sentinel = null;
        take();
      });
      pending = false;
      if (holders.size) tell(false); else drop();
    } catch {
      pending = false;
      // A refusal because the app was just hidden is not the device's answer: it is asked again on return.
      if (visible()) tell(true);
    }
  };

  const onVisibility = () => { if (visible()) take(); };

  return {
    hold(who, onBlocked) {
      if (!holders.size) win.document?.addEventListener('visibilitychange', onVisibility);
      holders.set(who, onBlocked);
      if (sentinel && !sentinel.released) { onBlocked(false); return; }
      sentinel = null;
      take();
    },
    release(who) {
      if (!holders.delete(who) || holders.size) return;
      win.document?.removeEventListener('visibilitychange', onVisibility);
      drop();
    },
  };
}

/** The one keeper the screens share. */
export const screenAwake = createKeeper();
