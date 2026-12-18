/** About, privacy and terms: plain read-only pages. Privacy and terms are drafts and say so at the top. */
import { t } from '../lib/i18n.js';
import { el, screen } from '../lib/ui.js';

/** @typedef {'about' | 'privacy' | 'terms'} LegalDoc */

/** How many heading and paragraph pairs each page has in the language files (`legal.<doc>.h1` ... `p<N>`). */
const SECTIONS = { about: 3, privacy: 6, terms: 6 };

/**
 * Draw one of the pages.
 * @param {HTMLElement} root  The element that holds the screen.
 * @param {LegalDoc} doc  Which page.
 * @returns {Promise<void>}
 */
export async function render(root, doc) {
  /** @type {HTMLElement[]} */
  const stage = [];
  if (doc !== 'about') stage.push(el('p', { class: 'status', role: 'note' }, [el('strong', {}, [t('legal.draft')])]));
  for (let i = 1; i <= SECTIONS[doc]; i += 1) {
    stage.push(el('h2', { class: 'section-title' }, [t(`legal.${doc}.h${i}`)]), el('p', { class: 'data__text' }, [t(`legal.${doc}.p${i}`)]));
  }
  stage.push(el('a', { class: 'btn', href: '#home' }, [t('legal.back')]));
  screen(root, t(`legal.${doc}.title`), stage, { wide: true, skip: t('nav.skip') });
}
