/**
 * Language handling: picks the language, loads its strings lazily, sets lang and dir on the page.
 * Every UI string comes from site/data/i18n/<code>.json; en.json is the reference and the fallback.
 * Slice 1 keeps the one saved choice here; the store (schema version and migrations) arrives with the backend.
 */

/**
 * @typedef {Object} Language
 * @property {string} code  Two-letter language code, also the name of its strings file.
 * @property {string} name  The language's own name, shown in the picker.
 * @property {'ltr'|'rtl'} dir  Reading direction.
 */

const DEFAULT = 'en';
const SAVED_KEY = 'tc.lang';

/** @type {Language[]} */
let languages = [];
/** @type {Record<string, any>} */
let strings = {};
/** @type {Record<string, any>} */
let fallback = {};
let current = DEFAULT;

/**
 * Fetch one JSON file from this site.
 * @param {string} url
 * @returns {Promise<any>}
 */
async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
}

/**
 * Read the saved language code; storage can be blocked, so a failure means none saved.
 * @returns {string|null}
 */
function readSaved() {
  try {
    return localStorage.getItem(SAVED_KEY);
  } catch {
    return null;
  }
}

/**
 * Pick the first supported language from: the ?lang= link, the saved choice, then the device languages.
 * @param {string[]} supported
 * @returns {string}
 */
function chooseLanguage(supported) {
  const asked = new URLSearchParams(location.search).get('lang');
  const device = (navigator.languages || [navigator.language]).map((l) => String(l).toLowerCase().split('-')[0]);
  const found = [asked, readSaved(), ...device].find((c) => c && supported.includes(c));
  return found || DEFAULT;
}

/**
 * Look a dotted key up in a strings tree.
 * @param {Record<string, any>} tree
 * @param {string} key  For example "home.start".
 * @returns {string|undefined}
 */
function lookup(tree, key) {
  const value = key.split('.').reduce((node, part) => (node == null ? undefined : node[part]), tree);
  return typeof value === 'string' ? value : undefined;
}

/**
 * Translate a key. A missing key shows the key itself, so a gap is visible rather than silent.
 * @param {string} key
 * @returns {string}
 */
export function t(key) {
  return lookup(strings, key) ?? lookup(fallback, key) ?? key;
}

/**
 * The languages the app offers, in picker order.
 * @returns {Language[]}
 */
export function listLanguages() {
  return languages;
}

/**
 * The code of the language in use.
 * @returns {string}
 */
export function getLanguage() {
  return current;
}

/**
 * Switch language: load its strings, then set lang, dir and the page title.
 * @param {string} code  A code from listLanguages().
 * @param {boolean} [remember]  Save the choice for next time (true when the person picked it).
 * @returns {Promise<void>}
 */
export async function setLanguage(code, remember = false) {
  const lang = languages.find((l) => l.code === code) || languages[0];
  strings = await fetchJson(`/data/i18n/${lang.code}.json`);
  current = lang.code;
  const root = document.documentElement;
  root.lang = lang.code;
  root.dir = lang.dir;
  document.title = t('app.name');
  if (remember) {
    try {
      localStorage.setItem(SAVED_KEY, lang.code);
    } catch {
      /* private mode or blocked storage: the choice lasts for this visit only */
    }
  }
}

/**
 * Load the language list and the reference strings, then apply the chosen language.
 * @returns {Promise<void>}
 */
export async function initLanguage() {
  languages = await fetchJson('/data/languages.json');
  fallback = await fetchJson(`/data/i18n/${DEFAULT}.json`);
  await setLanguage(chooseLanguage(languages.map((l) => l.code)));
}
