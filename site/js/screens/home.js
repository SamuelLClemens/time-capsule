/** Home: the logo and the app name, the main emblem (it opens a new story), a link to the stories and the language picker. */
import { getLanguage, listLanguages, setLanguage, t } from '../lib/i18n.js';
import { arrive, el, emblem, logoMark } from '../lib/ui.js';
import { todaysQuestion } from '../lib/ask.js';
import { unsentDrafts } from '../lib/store.js';
import { getMe, interviewStatus } from '../lib/api.js';
import { signInAvailable } from '../lib/availability.js';
import { textSizeControl } from '../lib/textsize-control.js';
import { applyUpdate, getVersion, updateReady } from '../lib/offline.js';

/**
 * Draw Home into the page. Called again after a language change, so it keeps the keyboard focus where it was.
 * @param {HTMLElement} root  The element that holds the screen.
 * @param {{ focusLanguage?: boolean }} [options]  Put focus back on the language picker after drawing.
 * @returns {Promise<void>}
 */
export async function render(root, options = {}) {
  const start = el('a', { class: 'emblem', href: '#entry' }, [
    el('span', { class: 'emblem__art' }, [emblem()]),
    el('span', { class: 'emblem__label' }, [t('home.start')]),
  ]);

  // The question of the day, and the way back to words typed but not yet saved online.
  const q = todaysQuestion();
  const card = el('section', { class: 'ask', 'aria-labelledby': 'ask-title' }, [
    el('h2', { class: 'ask__title', id: 'ask-title' }, [t('ask.title')]),
    el('p', { class: 'ask__text' }, [t(`ask.q${q}`)]),
    el('a', { class: 'btn', href: `#entry?ask=${q}` }, [t('ask.answer')]),
  ]);
  const unsent = unsentDrafts()[0];
  const keep = unsent ? el('a', { class: 'btn', href: `#entry?id=${encodeURIComponent(unsent.id)}` }, [t('home.continue')]) : null;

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

  const legal = el('nav', { class: 'legal-links', 'aria-label': t('legal.about.title') }, [
    el('a', { class: 'btn', href: '#about' }, [t('foot.about')]),
    el('a', { class: 'btn', href: '#privacy' }, [t('foot.privacy')]),
    el('a', { class: 'btn', href: '#terms' }, [t('foot.terms')]),
  ]);

  const version = el('p', { class: 'foot__version' });
  getVersion().then((v) => { if (v) version.textContent = `${t('foot.version')} ${v}`; });

  const update = el('button', { class: 'btn foot__update', type: 'button', id: 'update-ready' }, [t('foot.update')]);
  update.hidden = !updateReady();
  update.addEventListener('click', applyUpdate);
  window.addEventListener('tc:update-ready', () => { update.hidden = false; }, { once: true });

  root.replaceChildren(
    el('a', { class: 'skip', href: '#main' }, [t('nav.skip')]),
    el('div', { class: 'page' }, [
      el('div', { class: 'frame' }, [
        el('div', { class: 'frame__inner' }, [
          el('header', { class: 'masthead' }, [
            el('h1', { class: 'masthead__title masthead__title--logo' }, [el('span', { class: 'masthead__mark' }, [logoMark()]), t('app.name')]),
            el('p', { class: 'masthead__tagline' }, [t('app.tagline')]),
          ]),
          el('div', { class: 'stripes', 'aria-hidden': 'true' }),
          el('main', { id: 'main', class: 'stage' }, [start, ...(keep ? [keep] : []), el('a', { class: 'btn', href: '#timeline' }, [t('home.mine')]), card, legal]),
          el('footer', { class: 'foot' }, [
            el('label', { class: 'foot__label', for: 'language' }, [t('language.label')]),
            picker,
            el('p', { class: 'foot__label foot__textsize' }, [t('foot.textsize')]),
            textSizeControl(t('foot.textsize')),
            el('a', { class: 'btn foot__signin', id: 'signin-link', href: '#signin', hidden: '' }, [t('home.signin')]),
            version,
            update,
          ]),
        ]),
      ]),
    ]),
  );
  arrive(t('app.name'));
  // Nothing is offered that cannot work: Sign in only while sign-in is switched on, My trips only once signed in
  // (a trip lives on the server), and a signed-out visitor is told plainly that stories stay on this device.
  Promise.all([signInAvailable(), getMe()]).then(([canSignIn, me]) => {
    const link = /** @type {HTMLElement} */ (document.getElementById('signin-link'));
    link.hidden = !me.ok && !canSignIn; // signed in, the link leads to Sign out and Your data
    if (me.ok) {
      document.getElementById('main')?.insertBefore(el('a', { class: 'btn', id: 'trips', href: '#collections' }, [t('home.trips')]), document.querySelector('#main .ask'));
      return;
    }
    if (me.status === 401) legal.before(el('p', { class: 'status', id: 'device-note' }, [t(canSignIn ? 'home.deviceOnly' : 'home.deviceOnlyOff')]));
  });
  // "Talk with me" appears only when the interviewer is switched on and the person is signed in.
  interviewStatus().then((res) => {
    if (res.ok && res.data.available && !document.getElementById('talk')) document.getElementById('main')?.insertBefore(el('a', { class: 'btn', id: 'talk', href: '#interview' }, [t('home.talk')]), document.querySelector('#main .ask'));
  });
  if (options.focusLanguage) picker.focus();
}
