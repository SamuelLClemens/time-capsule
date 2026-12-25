/**
 * The page of the rebuilt story and interview screens (seaside look, css/seaside.css): skip link, the title on the
 * sky, the main part in one column, and the green "land" that holds a screen's actions. Home builds its own page.
 */
import { tide } from './scenery.js';
import { arrive, el } from './ui.js';

/**
 * @param {HTMLElement} root  The element that holds the screen.
 * @param {string} title  The screen's heading, already translated.
 * @param {HTMLElement[]} stage  The content of the main part.
 * @param {{ skip: string }} options  The translated skip-link text.
 * @returns {void}
 */
export function seasideScreen(root, title, stage, options) {
  root.replaceChildren(
    el('div', { class: 'seaside seaside--flow' }, [
      el('a', { class: 'skip', href: '#main' }, [options.skip]),
      el('header', { class: 'sea-head' }, [el('h1', { class: 'sea-head__title' }, [title])]),
      el('main', { id: 'main', class: 'stage stage--wide sea-main' }, stage),
    ]),
  );
  arrive(title);
}

/**
 * The band of land under a screen's words, with the wavy edge where it ends.
 * @param {HTMLElement[]} actions  Buttons, links styled as buttons, or a set of boxes.
 * @returns {HTMLElement}
 */
export function land(actions) {
  return el('div', { class: 'sea-land' }, [el('div', { class: 'sea-land__inner' }, actions), tide()]);
}
