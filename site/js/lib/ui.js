/** Small DOM helpers shared by the screens. Text is always set as text, never as HTML. */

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
 * The placeholder emblem: a sun disc in a ring, with the four-stripe arc behind it and four stars.
 * Colours come from CSS classes (tokens). Slice 4 replaces it with the finished component.
 * @returns {SVGElement}
 */
export function emblem() {
  const arc = (r, tone) => svg('path', { class: `art-arc art-arc--${tone}`, d: `M${100 - r} 118A${r} ${r} 0 0 1 ${100 + r} 118` });
  return svg('svg', { viewBox: '0 0 200 200', 'aria-hidden': 'true', focusable: 'false' }, [
    svg('circle', { class: 'art-ring', cx: '100', cy: '100', r: '92' }),
    arc(68, 'rust'), arc(60, 'teal'), arc(52, 'mustard'), arc(44, 'sage'),
    svg('circle', { class: 'art-sun', cx: '100', cy: '118', r: '34' }),
    star(50, 54, 9), star(150, 54, 9), star(52, 158, 8), star(148, 158, 8),
  ]);
}
