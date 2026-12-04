/** Offline shell: registers the service worker, checks for a new version when the person returns, and names the version. */

/**
 * Register the service worker and look for a new version whenever the app becomes visible again.
 * A new version is used at the next load; the page is never reloaded under the person's hands.
 * @returns {void}
 */
export function initOffline() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  navigator.serviceWorker.register('/sw.js').then((reg) => {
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
