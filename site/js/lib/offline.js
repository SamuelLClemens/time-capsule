/** Offline shell: registers the service worker, checks for a new version when the person returns, and names the version. */

/** @type {ServiceWorker | null} */
let waitingWorker = null;

/**
 * Remember a new worker that finished installing while an older one controls this page; tell the screens.
 * @param {ServiceWorkerRegistration} reg
 * @returns {void}
 */
function watchForUpdate(reg) {
  /** @param {ServiceWorker | null} w */
  const note = (w) => {
    if (!w || !navigator.serviceWorker.controller) return; // the first install is not an update
    waitingWorker = w;
    window.dispatchEvent(new CustomEvent('tc:update-ready'));
  };
  note(reg.waiting);
  reg.addEventListener('updatefound', () => {
    const w = reg.installing;
    if (w) w.addEventListener('statechange', () => { if (w.state === 'installed') note(w); });
  });
}

/**
 * @returns {boolean}  True when a new version is downloaded and waits for the person's tap.
 */
export function updateReady() {
  return waitingWorker !== null;
}

/**
 * The person asked for the new version: let the waiting worker take over, then reload once it has.
 * Only ever called from a tap, on a screen with no unsent words (drafts are kept on the device either way).
 * @returns {void}
 */
export function applyUpdate() {
  if (!waitingWorker) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => { location.reload(); }, { once: true });
  waitingWorker.postMessage({ type: 'skip-waiting' });
}

/**
 * Register the service worker and look for a new version whenever the app becomes visible again.
 * A new version waits until the person taps "Update" or closes the app; nothing reloads by itself.
 * @returns {void}
 */
export function initOffline() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  navigator.serviceWorker.register('/sw.js').then((reg) => {
    watchForUpdate(reg);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) reg.update().catch(() => {});
    });
  }).catch(() => {});
}

/**
 * The version of the files this page was served with, for the visible version line.
 * @returns {Promise<string>}  A short version, or an empty string when it cannot be read.
 */
export async function getVersion() {
  try {
    const res = await fetch('/asset-manifest.json', { cache: 'no-store' });
    return String((await res.json()).version || '');
  } catch {
    return '';
  }
}
