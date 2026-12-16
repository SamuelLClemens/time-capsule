/** Router only: picks the screen from the URL hash and loads its module on demand. */
import { initLanguage } from './lib/i18n.js';
import { initTextSize } from './lib/textsize.js';
import { initOffline } from './lib/offline.js';
import { initStore } from './lib/store.js';

/** @type {Record<string, () => Promise<{ render: (root: HTMLElement) => Promise<void> }>>} */
const ROUTES = {
  home: () => import('./screens/home.js'),
  signin: () => import('./screens/signin.js'),
  entry: () => import('./screens/entry.js'),
  timeline: () => import('./screens/timeline.js'),
  interview: () => import('./screens/interview.js'),
  account: () => import('./screens/account.js'),
  'account-delete': () => import('./screens/account-delete.js'),
};

// The component gallery is for development: it exists only on a local address.
if (['localhost', '127.0.0.1'].includes(location.hostname)) ROUTES.gallery = () => import('./screens/gallery.js');

const root = /** @type {HTMLElement} */ (document.getElementById('app'));

/**
 * Show the screen named by the hash; an unknown name shows Home.
 * @returns {Promise<void>}
 */
async function show() {
  const name = location.hash.slice(1).split('?')[0];
  const screen = await ROUTES[name in ROUTES ? name : 'home']();
  await screen.render(root);
}

/**
 * Start the app. If the language files cannot load, show a plain message in English (the last resort).
 * @returns {Promise<void>}
 */
async function main() {
  try {
    initTextSize();
    await initLanguage();
    initStore();
    await show();
    initOffline();
  } catch {
    root.textContent = 'be4now could not load. Please check the connection and try again.';
  }
}

window.addEventListener('hashchange', show);
main();
