/** Renders one gallery tile: ?v=A|B|C &screen=home|story &lang=en|he|... &theme=day|night &face=<css font family>. */
import { el, emblem } from '../../site/js/lib/ui.js';
import { TITLES } from './titles.js';

const q = new URLSearchParams(location.search);
const v = q.get('v') || 'B';
const screen = q.get('screen') || 'home';
const lang = q.get('lang') || 'en';
const theme = q.get('theme') || 'day';
const entry = TITLES[lang] || TITLES.en;

document.body.dataset.v = v;
document.documentElement.lang = lang;
document.documentElement.dir = entry.dir;
if (q.get('face')) document.documentElement.style.setProperty('--face-display', q.get('face'));

/** Copy one set of token values from tokens.css onto the root, so a tile shows day or night whatever the device is set to. */
function forceTheme(wantDark) {
  for (const sheet of document.styleSheets) {
    for (const rule of sheet.cssRules) {
      const isDark = Boolean(rule.media && rule.media.mediaText.includes('dark'));
      const blocks = isDark ? [...rule.cssRules] : (rule.selectorText === ':root' ? [rule] : []);
      if (isDark !== wantDark) continue;
      for (const inner of blocks) for (const name of inner.style) {
        if (name.startsWith('--')) document.documentElement.style.setProperty(name, inner.style.getPropertyValue(name));
      }
    }
  }
  document.documentElement.style.colorScheme = wantDark ? 'dark' : 'light';
}
forceTheme(false);
if (theme === 'night') forceTheme(true);

const stripes = () => el('div', { class: 'stripes', 'aria-hidden': 'true' });
const title = (cls) => el(cls === 'h1' ? 'h1' : 'h2', { class: cls === 'h1' ? 'masthead__title' : 'story__title' }, [entry.title]);

const home = el('main', { class: 'stage' }, [
  el('button', { class: 'emblem', type: 'button' }, [
    el('span', { class: 'emblem__art' }, [emblem()]),
    el('span', { class: 'emblem__label' }, [entry.start]),
  ]),
]);
const story = el('main', { class: 'story' }, [
  el('div', { class: 'story__photo', 'aria-hidden': 'true' }),
  el('div', { class: 'story__body' }, [el('p', {}, [entry.body])]),
]);

document.getElementById('app').append(
  el('div', { class: 'page' }, [el('div', { class: 'frame' }, [el('div', { class: 'frame__inner' }, [
    el('header', { class: 'masthead' }, [title('h1'), el('p', { class: 'masthead__tagline' }, [entry.tagline])]),
    stripes(),
    screen === 'story' ? story : home,
  ])])]),
);
