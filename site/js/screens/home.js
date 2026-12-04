/** Home: the app name, the main emblem button and the language picker. Slice 1 is a shell; the button is a placeholder. */
import { getLanguage, listLanguages, setLanguage, t } from '../lib/i18n.js';
import { el, emblem } from '../lib/ui.js';
import { getVersion } from '../lib/offline.js';

/**
 * Draw Home into the page. Called again after a language change, so it keeps the keyboard focus where it was.
 * @param {HTMLElement} root  The element that holds the screen.
 * @param {{ focusLanguage?: boolean }} [options]  Put focus back on the language picker after drawing.
 * @returns {Promise<void>}
 */
export async function render(root, options = {}) {
  const status = el('p', { class: 'status', role: 'status' });
  const start = el('button', { class: 'emblem', type: 'button' }, [
    el('span', { class: 'emblem__art' }, [emblem()]),
    el('span', { class: 'emblem__label' }, [t('home.start')]),
  ]);
  start.addEventListener('click', () => { status.textContent = t('home.soon'); });

  const picker = /** @type {HTMLSelectElement} */ (el('select', { class: 'foot__select', id: 'language' }));
  for (const lang of listLanguages()) {
    const option = /** @type {HTMLOptionElement} */ (el('option', { value: lang.code, lang: lang.code }, [lang.name]));
    option.selected = lang.code === getLanguage();
    picker.append(option);
  }
  picker.addEventListener('change', async () => {
    await setLanguage(picker.value, true);
    await render(root, { focusLanguage: true });
  });

  const version = el('p', { class: 'foot__version' });
  getVersion().then((v) => { if (v) version.textContent = `${t('foot.version')} ${v}`; });

  root.replaceChildren(
    el('a', { class: 'skip', href: '#main' }, [t('nav.skip')]),
    el('div', { class: 'page' }, [
      el('div', { class: 'frame' }, [
        el('div', { class: 'frame__inner' }, [
          el('header', { class: 'masthead' }, [
            el('h1', { class: 'masthead__title' }, [t('app.name')]),
            el('p', { class: 'masthead__tagline' }, [t('app.tagline')]),
          ]),
          el('div', { class: 'stripes', 'aria-hidden': 'true' }),
          el('main', { id: 'main', class: 'stage' }, [start, status]),
          el('footer', { class: 'foot' }, [
            el('label', { class: 'foot__label', for: 'language' }, [t('language.label')]),
            picker,
            el('a', { class: 'btn foot__signin', href: '#signin' }, [t('home.signin')]),
            version,
          ]),
        ]),
      ]),
    ]),
  );
  if (options.focusLanguage) picker.focus();
}
