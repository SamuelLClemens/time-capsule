/**
 * Home: the logo and the app name with the account state and Sign in, the main emblem (it opens a new story), today's
 * question, the story count with a cover (an example until there is a story), a three-step first-run explainer, and
 * the language picker. Everything shown is true today: stories are kept on this device, and online only when signed in.
 */
import { getLanguage, listLanguages, setLanguage, t } from '../lib/i18n.js';
import { arrive, el, emblem, logoMark } from '../lib/ui.js';
import { todaysQuestion } from '../lib/ask.js';
import { hasHiddenWords, listDrafts, ownerlessDrafts, unsentDrafts } from '../lib/store.js';
import { claimPanel } from './signin.js';
import { getMe, interviewStatus, listEntries } from '../lib/api.js';
import { formatDate } from '../lib/dates.js';
import { signInAvailable } from '../lib/availability.js';
import { textSizeControl } from '../lib/textsize-control.js';
import { applyUpdate, getVersion, updateReady } from '../lib/offline.js';

/**
 * A book-cover card: a spine of the four stripe colours beside a kicker, a title and an optional line.
 * @param {{ kicker: string, title: string, line?: string, example?: boolean }} cover
 * @returns {HTMLElement}
 */
function coverCard(cover) {
  const spine = el('span', { class: 'cover__spine', 'aria-hidden': 'true' }, ['rust', 'teal', 'mustard', 'sage'].map((c) => el('span', { class: `cover__stripe cover__stripe--${c}` })));
  const body = el('div', { class: 'cover__body' }, [
    el('p', { class: 'cover__kicker' }, [cover.kicker]),
    el('p', { class: 'cover__title' }, [cover.title]),
    ...(cover.line ? [el('p', { class: 'cover__line' }, [cover.line])] : []),
  ]);
  return el('div', { class: `cover${cover.example ? ' cover--example' : ''}` }, [spine, body]);
}

/**
 * First words of a story as a cover title: up to the first full stop or line, cut at a word.
 * @param {string} text
 * @returns {string}
 */
function firstWords(text) {
  const clean = text.replace(/\s+/g, ' ').trim();
  const stop = clean.search(/[.!?\u2026]\s|[.!?\u2026]$/);
  const one = stop > 0 ? clean.slice(0, stop + 1) : clean;
  return one.length <= 70 ? one : `${one.slice(0, 70).replace(/\s+\S*$/, '')}\u2026`;
}

/**
 * Fill the shelf: the story count and the newest story as a cover, or an example cover while there are none.
 * @param {HTMLElement} shelf
 * @param {{ count: number, more?: boolean, date: string, text: string } | null} latest  Null when there is no story yet.
 * @returns {void}
 */
function fillShelf(shelf, latest) {
  if (!latest) {
    shelf.replaceChildren(
      coverCard({ kicker: t('home.example'), title: t('home.exampleTitle'), line: t('home.exampleLine'), example: true }),
      el('p', { class: 'shelf__note' }, [t('home.exampleNote')]),
    );
    shelf.dataset.state = 'empty';
    return;
  }
  shelf.replaceChildren(
    coverCard({ kicker: formatDate(latest.date, getLanguage()), title: firstWords(latest.text) }),
    el('p', { class: 'shelf__count' }, [t('home.progress'), ' ', el('strong', {}, [`${latest.count}${latest.more ? '+' : ''}`])]),
    el('a', { class: 'btn', href: '#timeline' }, [t('home.mine')]),
  );
  shelf.dataset.state = 'has';
}

/**
 * The three first steps, drawn only while there is no story yet. The last step is told truthfully for the account state.
 * @returns {{ node: HTMLElement, third: HTMLElement }}
 */
function explainer() {
  const third = el('span', { class: 'steps__text' }, [t('home.explain.s3Open')]);
  const step = (/** @type {HTMLElement | string} */ body, /** @type {number} */ n) => el('li', { class: 'steps__item' }, [el('span', { class: 'steps__num', 'aria-hidden': 'true' }, [String(n)]), typeof body === 'string' ? el('span', { class: 'steps__text' }, [body]) : body]);
  const node = el('section', { class: 'explain', 'aria-labelledby': 'explain-title' }, [
    el('h2', { class: 'explain__title', id: 'explain-title' }, [t('home.explain.title')]),
    el('ol', { class: 'steps' }, [step(t('home.explain.s1'), 1), step(t('home.explain.s2'), 2), step(third, 3)]),
  ]);
  return { node, third };
}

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

  // Account state, always in view: who is signed in, or that stories stay on this device. Sign in only while it is switched on.
  const state = el('p', { class: 'account__state', id: 'account-state' }, [t('home.stateDevice')]);
  const signin = el('a', { class: 'btn account__btn', id: 'signin-link', href: '#signin', hidden: '' }, [t('home.signin')]);
  const account = el('div', { class: 'account' }, [state, signin]);

  // The story count with a cover (an example until there is a story) and, only until the first story, the three steps.
  const shelf = el('section', { class: 'shelf', id: 'shelf', 'aria-label': t('home.progress') });
  const first = explainer();
  const device = listDrafts().filter((d) => d.kind === 'new' && d.text.trim() !== '');
  const showShelf = (/** @type {{ count: number, more?: boolean, date: string, text: string } | null} */ latest) => {
    fillShelf(shelf, latest);
    first.node.hidden = !!latest;
  };
  showShelf(device.length ? { count: device.length, date: device[0].date, text: device[0].text } : null);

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
            account,
          ]),
          el('div', { class: 'stripes', 'aria-hidden': 'true' }),
          el('main', { id: 'main', class: 'stage stage--home' }, [start, ...(keep ? [keep] : []), card, shelf, first.node, legal]),
          el('footer', { class: 'foot' }, [
            el('label', { class: 'foot__label', for: 'language' }, [t('language.label')]),
            picker,
            el('p', { class: 'foot__label foot__textsize' }, [t('foot.textsize')]),
            textSizeControl(t('foot.textsize')),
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
  Promise.all([signInAvailable(), getMe()]).then(async ([canSignIn, me]) => {
    signin.hidden = !me.ok && !canSignIn; // signed in, the link leads to Sign out and Your data
    if (me.ok) {
      state.replaceChildren(t('signin.as'), ' ', el('bdi', {}, [me.data.user.email]));
      signin.textContent = t('home.account');
      first.third.textContent = t('home.explain.s3In');
      card.after(el('a', { class: 'btn', id: 'trips', href: '#collections' }, [t('home.trips')]));
      const ask = claimPanel(me.data.user, ownerlessDrafts().filter((d) => !d.declined?.includes(me.data.user.id)), () => render(root));
      if (ask && start.isConnected) start.before(ask);
      const list = await listEntries({ profile: me.data.profiles[0]?.id, limit: 100 });
      if (list.ok) {
        const found = list.data.entries;
        showShelf(found.length ? { count: found.length, more: found.length >= 100, date: found[0].occurred_at, text: found[0].excerpt } : null);
      }
      return;
    }
    if (!canSignIn) first.third.textContent = t('home.explain.s3Off');
    if (me.status === 401 && hasHiddenWords()) legal.before(el('p', { class: 'status', id: 'hidden-words' }, [t('claim.hidden')]));
    if (me.status === 401 && first.node.hidden) legal.before(el('p', { class: 'status', id: 'device-note' }, [t(canSignIn ? 'home.deviceOnly' : 'home.deviceOnlyOff')]));
  });
  // "Talk with me" appears only when the interviewer is switched on and the person is signed in.
  interviewStatus().then((res) => {
    if (res.ok && res.data.available && !document.getElementById('talk')) card.after(el('a', { class: 'btn', id: 'talk', href: '#interview' }, [t('home.talk')]));
  });
  if (options.focusLanguage) picker.focus();
}
