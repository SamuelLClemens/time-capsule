/** Component gallery: every component in one place, for development. Reachable only on a local address. */
import { t } from '../lib/i18n.js';
import { textSizeControl } from '../lib/textsize-control.js';
import { button, card, el, emblem, field, recState, speakerButton, stars, stripeArc } from '../lib/ui.js';

/**
 * A titled block.
 * @param {string} title
 * @param {HTMLElement[]} children
 * @returns {HTMLElement}
 */
function section(title, children) {
  return el('section', { class: 'gallery__section' }, [el('h2', { class: 'gallery__title' }, [title]), ...children]);
}

/**
 * Draw the gallery.
 * @param {HTMLElement} root
 * @returns {Promise<void>}
 */
export async function render(root) {
  root.replaceChildren(
    el('div', { class: 'page' }, [el('div', { class: 'frame' }, [el('div', { class: 'frame__inner' }, [
      el('header', { class: 'masthead' }, [el('h1', { class: 'masthead__title' }, [t('gallery.title')])]),
      el('div', { class: 'stripes', 'aria-hidden': 'true' }),
      el('main', { id: 'main', class: 'gallery' }, [
        section(t('gallery.textsize'), [textSizeControl(t('gallery.textsize'))]),
        section(t('gallery.buttons'), [
          button(t('home.start'), { tone: 'primary' }),
          button(t('gallery.quiet')),
          button(t('gallery.danger'), { tone: 'danger' }),
          button(t('gallery.disabled'), { disabled: true }),
        ]),
        section(t('gallery.emblem'), [el('div', { class: 'emblem__art' }, [emblem()]), stripeArc(), stars()]),
        section(t('gallery.field'), [
          field({ id: 'g-name', label: t('gallery.fieldLabel'), hint: t('gallery.fieldHint'), mic: t('gallery.mic') }),
          field({ id: 'g-story', label: t('gallery.storyLabel'), mic: t('gallery.mic'), multiline: true }),
        ]),
        section(t('gallery.speaker'), [card(t('gallery.cardTitle'), t('gallery.cardBody'), [speakerButton(t('gallery.speak')), button(t('gallery.quiet'))])]),
        section(t('gallery.record'), [
          recState('idle', t('gallery.recIdle')), recState('recording', t('gallery.recRecording')),
          recState('paused', t('gallery.recPaused')), recState('saved', t('gallery.recSaved')),
        ]),
      ]),
    ])])]),
  );
}
