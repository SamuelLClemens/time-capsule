/** Small DOM helpers shared by the screens. Text is always set as text, never as HTML. */
import { t } from './i18n.js';
import { HOME_ART, LOGO } from './mark.js';

/** @typedef {import('./mark.js').Shape} Shape */

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Create an HTML element.
 * @param {string} tag
 * @param {Record<string, string>} [attrs]  Attributes; "class" sets the class list.
 * @param {(Node|string)[]} [children]
 * @returns {HTMLElement}
 */
export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

/**
 * Create an SVG element.
 * @param {string} tag
 * @param {Record<string, string>} [attrs]
 * @param {SVGElement[]} [children]
 * @returns {SVGElement}
 */
function svg(tag, attrs = {}, children = []) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

/**
 * A four-point star path centred on a point.
 * @param {number} x
 * @param {number} y
 * @param {number} s  Half the star's width.
 * @returns {SVGElement}
 */
function star(x, y, s) {
  const d = `M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z`;
  return svg('path', { class: 'art-star', d });
}

/**
 * Draw one of the mark's pictures. Hidden from assistive technology: the text beside it names it.
 * @param {{ viewBox: string, fit?: string, shapes: Shape[] }} art  "fit" is preserveAspectRatio.
 * @returns {SVGElement}
 */
export function drawing(art) {
  return svg('svg', { viewBox: art.viewBox, ...(art.fit ? { preserveAspectRatio: art.fit } : {}), 'aria-hidden': 'true', focusable: 'false' }, art.shapes.map(([tag, attrs]) => svg(tag, attrs)));
}

/**
 * The picture on the main "Tell a story" button (and the empty states): the open book with the sun rising above it.
 * Colours come from CSS classes (tokens).
 * @returns {SVGElement}
 */
export function emblem() {
  return drawing(HOME_ART);
}

/**
 * The small logo that sits beside the app's name in the masthead.
 * @returns {SVGElement}
 */
export function logoMark() {
  return drawing(LOGO);
}

/**
 * A button with an optional icon and always a text label.
 * @param {string} label
 * @param {{ tone?: 'primary'|'quiet'|'danger', icon?: SVGElement, disabled?: boolean }} [options]
 * @returns {HTMLButtonElement}
 */
export function button(label, options = {}) {
  const tone = options.tone && options.tone !== 'quiet' ? ` btn--${options.tone}` : '';
  const node = /** @type {HTMLButtonElement} */ (el('button', { class: `btn${tone}`, type: 'button' }));
  if (options.icon) node.append(options.icon);
  node.append(label);
  if (options.disabled) node.disabled = true;
  return node;
}

/**
 * A small icon from a path. Hidden from assistive technology; the button's text names it.
 * @param {string} d  SVG path data in a 24 by 24 box.
 * @returns {SVGElement}
 */
function icon(d) {
  return svg('svg', { class: 'btn__icon', viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }, [svg('path', { d })]);
}

const MIC = 'M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1A7 7 0 0 0 19 11h-2Z';
const SPEAKER = 'M4 9v6h4l5 4V5L8 9H4Zm12.5 3a4 4 0 0 0-2-3.5v7a4 4 0 0 0 2-3.5Z';

/**
 * The microphone button that sits beside a text box.
 * @param {string} label  Visible text, such as "Speak".
 * @returns {HTMLButtonElement}
 */
export function micButton(label) {
  return button(label, { icon: icon(MIC) });
}

/**
 * The read-aloud button that sits beside a text.
 * @param {string} label  Visible text, such as "Read aloud".
 * @returns {HTMLButtonElement}
 */
export function speakerButton(label) {
  return button(label, { icon: icon(SPEAKER) });
}

/**
 * A card with a title, body text and optional action buttons.
 * @param {string} title
 * @param {string} body
 * @param {HTMLElement[]} [actions]
 * @returns {HTMLElement}
 */
export function card(title, body, actions = []) {
  const parts = [el('h3', { class: 'card__title' }, [title]), el('p', { class: 'card__body' }, [body])];
  if (actions.length) parts.push(el('div', { class: 'card__actions' }, actions));
  return el('article', { class: 'card' }, parts);
}

/**
 * A labelled text box with a microphone beside it. The label is tied to the box; the hint is read with it.
 * @param {{ id: string, label: string, hint?: string, mic: string, multiline?: boolean }} spec
 * @returns {HTMLElement}
 */
export function field(spec) {
  /** @type {Record<string, string>} */
  const attrs = { class: 'field__input', id: spec.id };
  if (spec.hint) attrs['aria-describedby'] = `${spec.id}-hint`;
  const input = el(spec.multiline ? 'textarea' : 'input', spec.multiline ? attrs : { ...attrs, type: 'text' });
  const parts = [el('label', { class: 'field__label', for: spec.id }, [spec.label])];
  if (spec.hint) parts.push(el('p', { class: 'field__hint', id: `${spec.id}-hint` }, [spec.hint]));
  parts.push(el('div', { class: 'field__row' }, [input, micButton(spec.mic)]));
  return el('div', { class: 'field' }, parts);
}

/**
 * A record-state indicator: a shape plus words, so the state never relies on colour.
 * @param {'idle'|'recording'|'paused'|'saved'} state
 * @param {string} words  The state in words, already translated.
 * @returns {HTMLElement}
 */
export function recState(state, words) {
  return el('span', { class: 'rec', 'data-state': state, role: 'status' }, [el('span', { class: 'rec__dot', 'aria-hidden': 'true' }), words]);
}

/**
 * A row of four-point stars, decoration only.
 * @param {number} [count]
 * @returns {HTMLElement}
 */
export function stars(count = 4) {
  const row = el('div', { class: 'stars', 'aria-hidden': 'true' });
  for (let i = 0; i < count; i += 1) row.append(svg('svg', { viewBox: '0 0 24 24' }, [star(12, 12, 11)]));
  return row;
}

/**
 * The four-stripe arc on its own, decoration only.
 * @returns {HTMLElement}
 */
export function stripeArc() {
  /** @param {number} r @param {string} tone */
  const arc = (r, tone) => svg('path', { class: `art-arc art-arc--${tone}`, d: `M${100 - r} 100A${r} ${r} 0 0 1 ${100 + r} 100` });
  return el('div', { class: 'stripe-arc', 'aria-hidden': 'true' }, [
    svg('svg', { viewBox: '0 0 200 110', focusable: 'false' }, [arc(88, 'rust'), arc(76, 'teal'), arc(64, 'mustard'), arc(52, 'sage')]),
  ]);
}

/**
 * Give the browser bar the colour of the page under it: the sky on the seaside screens (the value written in
 * index.html), the paper on the old ones (data-paper). Both schemes are set, so a day or night switch needs nothing.
 * @returns {void}
 */
function paintBar() {
  const paper = !document.querySelector('.seaside');
  for (const meta of /** @type {NodeListOf<HTMLMetaElement>} */ (document.querySelectorAll('meta[name="theme-color"]'))) {
    meta.dataset.sky ||= meta.content;
    meta.content = (paper && meta.dataset.paper) || meta.dataset.sky;
  }
}

/**
 * A screen has just opened: give the tab its own title and move the keyboard focus (and so the screen reader) to
 * the screen's heading. A screen that puts the focus somewhere better, such as the writing area, does so after this.
 * @param {string} title  The screen's heading, already translated.
 * @returns {void}
 */
export function arrive(title) {
  paintBar();
  const app = t('app.name');
  document.title = title === app ? app : `${title} - ${app}`;
  const heading = document.querySelector('h1');
  if (!heading) return;
  heading.setAttribute('tabindex', '-1');
  heading.focus({ preventScroll: true });
}

/**
 * The skip link of every screen. It moves the keyboard to the main part and leaves the address alone: the address
 * is the route, so "#main" followed as a link would open another screen.
 * @param {string} label  The translated link text.
 * @returns {HTMLElement}
 */
export function skipLink(label) {
  const link = el('a', { class: 'skip', href: '#main' }, [label]);
  link.addEventListener('click', (event) => {
    event.preventDefault();
    const main = document.getElementById('main');
    main?.setAttribute('tabindex', '-1');
    main?.focus();
  });
  return link;
}

/**
 * The poster page every screen shares: skip link, frame, title, stripe band and the main part.
 * @param {HTMLElement} root  The element that holds the screen.
 * @param {string} title  The screen's heading, already translated.
 * @param {HTMLElement[]} stage  The content of the main part.
 * @param {{ wide?: boolean, skip: string }} options  `wide` lays the main part out from the top and full width (lists, forms); `skip` is the translated skip-link text.
 * @returns {void}
 */
export function screen(root, title, stage, options) {
  root.replaceChildren(
    skipLink(options.skip),
    el('div', { class: 'page' }, [
      el('div', { class: 'frame' }, [
        el('div', { class: 'frame__inner' }, [
          el('header', { class: 'masthead' }, [el('h1', { class: 'masthead__title' }, [title])]),
          el('div', { class: 'stripes', 'aria-hidden': 'true' }),
          el('main', { id: 'main', class: options.wide ? 'stage stage--wide' : 'stage' }, stage),
        ]),
      ]),
    ]),
  );
  arrive(title);
}

/**
 * A polite status line that screen readers announce when its text changes.
 * @returns {HTMLElement}
 */
export function statusLine() {
  return el('p', { class: 'status', role: 'status' });
}
