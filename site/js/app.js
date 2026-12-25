/** Router only: picks the screen from the URL hash and loads its module on demand. */
import { initLanguage, t } from './lib/i18n.js';
import { initTextSize } from './lib/textsize.js';
import { initOffline } from './lib/offline.js';
import { hasOwnedDrafts, initStore } from './lib/store.js';
import { accountSettled } from './lib/account.js';

/** @type {Record<string, () => Promise<{ render: (root: HTMLElement) => Promise<void> }>>} */
const ROUTES = {
  home: () => import('./screens/home.js'),
  signin: () => import('./screens/signin.js'),
  entry: () => import('./screens/entry.js'),
  timeline: () => import('./screens/timeline.js'),
  interview: () => import('./screens/interview.js'),
  collections: () => import('./screens/collections.js'),
  trip: () => import('./screens/trip.js'),
  account: () => import('./screens/account.js'),
  'account-delete': () => import('./screens/account-delete.js'),
  about: () => import('./screens/legal.js').then((m) => ({ render: (root) => m.render(root, 'about') })),
  privacy: () => import('./screens/legal.js').then((m) => ({ render: (root) => m.render(root, 'privacy') })),
  terms: () => import('./screens/legal.js').then((m) => ({ render: (root) => m.render(root, 'terms') })),
};

// The component gallery is for development: it exists only on a local address.
if (['localhost', '127.0.0.1'].includes(location.hostname)) ROUTES.gallery = () => import('./screens/gallery.js');

const root = /** @type {HTMLElement} */ (document.getElementById('app'));
/** True once a first screen is drawn. */
let drawn = false;

/**
 * Mark the link to the screen that is open as the current page, in every navigation on it.
 * @returns {void}
 */
function markCurrent() {
  const here = location.hash.split('?')[0] || '#home';
  for (const a of document.querySelectorAll('nav a[href]')) {
    if (a.getAttribute('href') === here) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
}

/**
 * Show the screen named by the hash; an unknown name shows Home.
 * @returns {Promise<void>}
 */
async function show() {
  const name = location.hash.slice(1).split('?')[0];
  const known = name in ROUTES;
  const screen = await ROUTES[known ? name : 'home']();
  // Know who is signed in before drawing words that belong to an account.
  if (!drawn || hasOwnedDrafts()) await accountSettled();
  drawn = true;
  await screen.render(root);
  markCurrent();
  if (name && !known) {
    // A mistyped or old link shows Home, so say so: a short line at the top of the main part.
    const line = document.createElement('p');
    line.className = 'status';
    line.setAttribute('role', 'status');
    line.textContent = t('nav.notHere');
    (document.querySelector('#main .masthead') || document.getElementById('main'))?.prepend(line);
  }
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
