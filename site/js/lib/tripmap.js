/**
 * A trip drawn as a plain SVG plot: the places in the order they were noted, joined by a line, numbered.
 * There is no map library and no basemap (no tiles, no new host); north is up. A cosine correction keeps
 * distances in proportion at the trip's latitude. Colours come from CSS classes (css/trips.css).
 */
const SVG_NS = 'http://www.w3.org/2000/svg';
const W = 320;
const H = 240;
const PAD = 36;
/** The smallest span drawn, in degrees (about 200 m), so notes made in one spot do not blow up into a huge scatter. */
const MIN_SPAN = 0.002;

/**
 * @param {string} tag
 * @param {Record<string, string>} attrs
 * @param {(SVGElement | string)[]} [children]
 * @returns {SVGElement}
 */
function node(tag, attrs, children = []) {
  const n = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attrs)) n.setAttribute(name, value);
  n.append(...children);
  return n;
}

/**
 * Where each point falls in the 320 by 240 box.
 * @param {{ lat: number, lng: number }[]} points  At least one.
 * @returns {{ x: number, y: number }[]}
 */
export function project(points) {
  const lat0 = points.reduce((sum, p) => sum + p.lat, 0) / points.length;
  const kx = Math.max(Math.cos((lat0 * Math.PI) / 180), 0.05);
  // A trip across the 180 degree line (Fiji to Samoa) is drawn the short way round, not across the whole world.
  const east = points.map((p) => p.lng);
  const wraps = Math.max(...east) - Math.min(...east) > 180;
  const xs = east.map((lng) => (wraps && lng < 0 ? lng + 360 : lng) * kx);
  const ys = points.map((p) => -p.lat);
  const lo = (/** @type {number[]} */ a) => Math.min(...a);
  const hi = (/** @type {number[]} */ a) => Math.max(...a);
  const spanX = Math.max(hi(xs) - lo(xs), MIN_SPAN * kx);
  const spanY = Math.max(hi(ys) - lo(ys), MIN_SPAN);
  const scale = Math.min((W - 2 * PAD) / spanX, (H - 2 * PAD) / spanY);
  const offX = W / 2 - ((lo(xs) + hi(xs)) / 2) * scale;
  const offY = H / 2 - ((lo(ys) + hi(ys)) / 2) * scale;
  return points.map((p, i) => ({ x: Math.round((xs[i] * scale + offX) * 10) / 10, y: Math.round((ys[i] * scale + offY) * 10) / 10 }));
}

/**
 * @param {{ lat: number, lng: number }[]} points  The places, oldest first (at least one).
 * @param {string} label  What the picture is, in words, for assistive technology (the list below carries the details).
 * @returns {SVGElement}
 */
export function tripMap(points, label) {
  const spots = project(points);
  const grid = [1, 2, 3].flatMap((i) => [
    node('line', { class: 'tripmap__grid', x1: String((W * i) / 4), y1: '0', x2: String((W * i) / 4), y2: String(H) }),
    node('line', { class: 'tripmap__grid', x1: '0', y1: String((H * i) / 4), x2: String(W), y2: String((H * i) / 4) }),
  ]);
  const route = spots.length > 1 ? [node('polyline', { class: 'tripmap__route', points: spots.map((s) => `${s.x},${s.y}`).join(' ') })] : [];
  const dots = spots.flatMap((s, i) => [
    node('circle', { class: i === spots.length - 1 ? 'tripmap__dot tripmap__dot--last' : 'tripmap__dot', cx: String(s.x), cy: String(s.y), r: '13' }),
    node('text', { class: i === spots.length - 1 ? 'tripmap__num tripmap__num--last' : 'tripmap__num', x: String(s.x), y: String(s.y + 5), 'text-anchor': 'middle' }, [String(i + 1)]),
  ]);
  const north = node('path', { class: 'tripmap__north', d: `M${W - 22} 34V12M${W - 22} 12l-5 8M${W - 22} 12l5 8` });
  return node('svg', { class: 'tripmap', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': label, focusable: 'false' }, [
    node('rect', { class: 'tripmap__frame', x: '1', y: '1', width: String(W - 2), height: String(H - 2), rx: '10' }),
    ...grid, ...route, north, ...dots,
  ]);
}
