/** The text size control: three buttons, the chosen one marked. Used on Home and in the gallery. */
import { SIZES, getTextSize, setTextSize } from './textsize.js';
import { button, el } from './ui.js';

/**
 * @param {string} label  The accessible name of the group (already translated).
 * @returns {HTMLElement}  A row of three buttons (100, 150, 200 percent); the chosen one has aria-pressed.
 */
export function textSizeControl(label) {
  const row = el('div', { class: 'textsize', role: 'group', 'aria-label': label });
  const buttons = SIZES.map((size) => {
    const b = button(`${size}%`);
    b.classList.add('textsize__btn');
    b.setAttribute('aria-pressed', String(size === getTextSize()));
    b.addEventListener('click', () => {
      setTextSize(size);
      buttons.forEach((x, i) => x.setAttribute('aria-pressed', String(SIZES[i] === size)));
    });
    return b;
  });
  row.append(...buttons);
  return row;
}
