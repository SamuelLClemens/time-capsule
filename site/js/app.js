/** Router only: picks the screen from the URL hash and loads its module on demand. */
import { initLanguage } from './lib/i18n.js';

/** @type {Record<string, () => Promise<{ render: (root: HTMLElement) => Promise<void> }>>} */
const ROUTES = {
  home: () => import('./screens/home.js'),
};

const root = /** @type {HTMLElement} */ (document.getElementById('app'));

/**
 * Show the screen named by the hash; an unknown name shows Home.
 * @returns {Promise<void>}
 */
async function show() {
  const name = location.hash.slice(1);
  const screen = await ROUTES[name in ROUTES ? name : 'home']();
  await screen.render(root);
}

/**
 * Start the app. If the language files cannot load, show a plain message in English (the last resort).
 * @returns {Promise<void>}
 */
async function main() {
  try {
    await initLanguage();
    await show();
  } catch {
    root.textContent = 'Time Capsule could not load. Please check the connection and try again.';
  }
}

window.addEventListener('hashchange', show);
main();
