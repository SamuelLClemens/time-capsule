/**
 * The seaside scene and button icons of the rebuilt Home (owner pick 2026-12-25). Path data only; every colour
 * comes from a CSS class. The scene is layered so it can be wide without squashing the sun or the house: the sea
 * and land stretch, the sun stays at the end side and the house at the start side.
 */
import { drawing, el } from './ui.js';

/** @typedef {import('./mark.js').Shape} Shape */

/** @type {{ viewBox: string, fit: string, shapes: Shape[] }} */
const SUN = { viewBox: '262 0 113 190', fit: 'xMaxYMax meet', shapes: [['circle', { class: 'scene-sun', cx: '366', cy: '135', r: '104' }]] };

/** @type {{ viewBox: string, fit: string, shapes: Shape[] }} */
const GROUND = {
  viewBox: '0 0 375 190',
  fit: 'none',
  shapes: [
    ['path', { class: 'scene-sea', d: 'M0 117C74 113 156 119 232 116C292 114 336 118 375 115V190H0Z' }],
    ['path', { class: 'scene-land', d: 'M0 88C40 80 110 82 150 90C184 97 192 134 236 150C280 167 328 165 375 173V190H0Z' }],
    ['path', { class: 'scene-wave', d: 'M0 88C40 80 110 82 150 90C184 97 192 134 236 150C280 167 328 165 375 173' }],
  ],
};

/** @type {{ viewBox: string, fit: string, shapes: Shape[] }} */
const GLINTS = { viewBox: '262 0 113 190', fit: 'xMaxYMax meet', shapes: [['path', { class: 'scene-glint', d: 'M266 129C298 127 334 131 371 128M294 145h54' }]] };

/** The door's path ends at the shore on a phone, and runs down to the buttons where the scene is wide. */
const PATH_NARROW = 'M87 91h15c3 14 16 22 49 29c17 5 33 9 47 14l11 7c-19 1-45-3-65-10c-31-10-56-24-57-40Z';
const PATH_WIDE = 'M87 91h15c3 14 16 22 49 29c28 9 49 32 58 62q-24 11-52 1c-3-30-17-41-39-49c-24-10-32-27-31-43Z';

/** @type {{ viewBox: string, fit: string, shapes: Shape[] }} */
const HOUSE = {
  viewBox: '0 0 240 190',
  fit: 'xMinYMax meet',
  shapes: [
    ['path', { class: 'scene-path scene-path--narrow', d: PATH_NARROW }],
    ['path', { class: 'scene-path scene-path--wide', d: PATH_WIDE }],
    ['path', { class: 'scene-wall', d: 'M46 50h80v39q-40-3-80 0Z' }],
    ['path', { class: 'scene-roof', d: 'M38 53L58 23h58l20 29q-49 3-98 1Z' }],
    ['path', { class: 'scene-window', d: 'M56 60h28v19H56Z' }],
    ['path', { class: 'scene-frame', d: 'M70 60v19' }],
    ['path', { class: 'scene-roof', d: 'M95 89V68q7-8 15 0v21Z' }],
  ],
};

/**
 * The house by the sea. Decoration only.
 * @returns {HTMLElement}
 */
export function seasideScene() {
  return el('div', { class: 'scene', 'aria-hidden': 'true' }, [drawing(SUN), drawing(GROUND), drawing(GLINTS), drawing(HOUSE)]);
}

/**
 * The wavy edge where the land ends and the page goes on.
 * @returns {HTMLElement}
 */
export function tide() {
  return el('div', { class: 'tide', 'aria-hidden': 'true' }, [drawing({ viewBox: '0 0 375 28', fit: 'none', shapes: [['path', { class: 'scene-land', d: 'M0 0H375V9C332 1 298 23 244 19C190 15 168 3 112 8C70 12 42 26 0 17Z' }]] })]);
}

/** @type {Record<string, Shape[]>} */
const ICONS = {
  mic: [
    ['path', { class: 'ink-fill', d: 'M15.6 2.5c3.7-.2 6 2.4 6.1 6l.1 7.2c0 3.6-2.3 6-5.7 6.1-3.5.1-5.9-2.2-6-5.8l-.2-7.3c0-3.6 2.2-6 5.7-6.2Z' }],
    ['path', { class: 'ink-line', d: 'M5.5 14.5c-.2 7 4.3 11.7 10.7 11.6 6.3 0 10.6-4.6 10.4-11.2M16.2 26.5l-.3 3.8M10.5 30.2c3.6-.7 7.4-.6 11-.1' }],
  ],
  pencil: [['path', { class: 'ink-line', d: 'M4 28l2.4-8.2L21.8 4.2c2-1.6 3.6-1.2 5.2.4s2 3.4.3 5.2L11.9 25.4 4 28ZM18.5 7.8l5.8 5.6M6.6 20.2l5.1 5' }]],
  pages: [['path', { class: 'ink-line', d: 'M7.5 8.5L24 7.8l.8 20.4-16.9.6ZM11 4.2l17.6-.6.7 19.8M12 15c3-.4 5.6-.4 8.4-.2M12.2 20.8c2-.2 3.8-.2 5.6 0' }]],
  talk: [['path', { class: 'ink-line', d: 'M4.2 6.4c7.6-.8 15.8-.7 23.6-.1l.3 15.4c-4.3.5-8.6.5-12.6.4L8 28l.7-5.9-4.4-.4ZM10 12.5c4-.3 8-.3 12-.1M10.2 17c2.6-.2 5-.2 7.4 0' }]],
  trip: [['path', { class: 'ink-line', d: 'M16.2 3.5c5.8-.1 9.6 4.3 9.4 9.7-.3 6.2-6.200 11.4-9.5 15.6-3.6-4.4-9.500-9.6-9.7-15.800-.1-5.4 3.9-9.400 9.800-9.5ZM16 9.600a3.6 3.600 0 1 0 .1 0Z' }]],
};

/**
 * A hand-drawn button icon. Hidden from assistive technology; the button's words name it.
 * @param {string} name  One of mic, pencil, pages, talk, trip.
 * @returns {HTMLElement}
 */
export function seasideIcon(name) {
  return el('span', { class: 'seaside__icon', 'aria-hidden': 'true' }, [drawing({ viewBox: '0 0 32 32', shapes: ICONS[name] })]);
}
