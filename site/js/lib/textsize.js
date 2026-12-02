/** Text size: 100%, 150% or 200% of the device's base size, remembered on this device. */

const KEY = 'be4now.textsize';
export const SIZES = [100, 150, 200];

/**
 * Read the saved size; anything unexpected means 100.
 * @returns {number}
 */
export function getTextSize() {
  try {
    const n = Number(localStorage.getItem(KEY));
    return SIZES.includes(n) ? n : 100;
  } catch {
    return 100;
  }
}

/**
 * Apply a size to the page and remember it. Sizes elsewhere are in rem, so everything follows.
 * @param {number} percent  One of SIZES.
 * @param {boolean} [save]  Remember the choice (default true).
 * @returns {void}
 */
export function setTextSize(percent, save = true) {
  const value = SIZES.includes(percent) ? percent : 100;
  document.documentElement.style.fontSize = `${value}%`;
  if (!save) return;
  try {
    localStorage.setItem(KEY, String(value));
  } catch {
    /* storage may be blocked; the size still applies for this visit */
  }
}

/**
 * Apply the saved size at start-up.
 * @returns {void}
 */
export function initTextSize() {
  setTextSize(getTextSize(), false);
}
