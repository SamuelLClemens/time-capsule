/**
 * A word-by-word comparison of two texts, for the highlighted change the person keeps or undoes (slice 11).
 * Pure: no database, no model. The text is cut into words that carry their trailing space, so joining the "same" and
 * "add" pieces gives the new text back exactly; the "del" pieces are the old words that are gone.
 */

/** @typedef {{ kind: 'same' | 'add' | 'del', text: string }} Segment */

/** Largest table the comparison may fill; past it the whole middle part is shown as replaced (still correct, less fine). */
const MAX_CELLS = 4_000_000;

/**
 * @param {string} text  Any text.
 * @returns {string[]}  Its words, each with the white space after it; leading white space stays on the first word.
 */
function pieces(text) {
  return text.match(/\s*\S+\s*|\s+/g) ?? [];
}

/**
 * @param {string} a  The old text.
 * @param {string} b  The new text.
 * @returns {Segment[]}  The pieces in order; neighbours of the same kind are joined.
 */
export function wordDiff(a, b) {
  const x = pieces(a);
  const y = pieces(b);
  const key = (/** @type {string} */ s) => s.trim();
  let start = 0;
  while (start < x.length && start < y.length && key(x[start]) === key(y[start])) start += 1;
  let endX = x.length;
  let endY = y.length;
  while (endX > start && endY > start && key(x[endX - 1]) === key(y[endY - 1])) { endX -= 1; endY -= 1; }
  /** @type {Segment[]} */
  const out = [];
  const push = (/** @type {Segment['kind']} */ kind, /** @type {string} */ text) => {
    if (!text) return;
    const last = out[out.length - 1];
    if (last && last.kind === kind) last.text += text; else out.push({ kind, text });
  };
  push('same', x.slice(0, start).join(''));
  const m = endX - start;
  const n = endY - start;
  if (m * n > MAX_CELLS || m === 0 || n === 0) {
    push('del', x.slice(start, endX).join(''));
    push('add', y.slice(start, endY).join(''));
  } else {
    // Longest common subsequence of the middle part.
    const width = n + 1;
    const table = new Uint16Array((m + 1) * width);
    for (let i = m - 1; i >= 0; i -= 1) {
      for (let j = n - 1; j >= 0; j -= 1) {
        table[i * width + j] = key(x[start + i]) === key(y[start + j]) ? table[(i + 1) * width + j + 1] + 1 : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (key(x[start + i]) === key(y[start + j])) { push('same', y[start + j]); i += 1; j += 1; }
      else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) { push('del', x[start + i]); i += 1; }
      else { push('add', y[start + j]); j += 1; }
    }
    while (i < m) { push('del', x[start + i]); i += 1; }
    while (j < n) { push('add', y[start + j]); j += 1; }
  }
  push('same', y.slice(endY).join(''));
  return out;
}
