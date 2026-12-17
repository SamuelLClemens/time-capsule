/**
 * Collections: the person's story and their trips, and a form to start a trip. A trip is opened on its own screen
 * (trip.js). Starting a trip needs the server (the trip is a collection that lives there); the typed name stays in
 * the box if it fails.
 */
import { createCollection, getMe, listCollections } from '../lib/api.js';
import { t } from '../lib/i18n.js';
import { newEntryId } from '../lib/store.js';
import { button, el, screen, statusLine } from '../lib/ui.js';
import { micFor } from '../lib/voice-ui.js';

/**
 * @param {HTMLElement} root  The element that holds the screen.
 * @returns {Promise<void>}
 */
export async function render(root) {
  const status = statusLine();
  const list = el('ul', { class: 'entry-list' });
  const name = /** @type {HTMLInputElement} */ (el('input', { class: 'field__input', id: 'trip-name', type: 'text', 'aria-describedby': 'trip-name-hint', autocomplete: 'off', maxlength: '100' }));
  const start = button(t('collections.start'), { tone: 'primary' });
  const form = el('div', { class: 'trip-form' }, [
    el('h2', { class: 'section-title' }, [t('collections.newTitle')]),
    el('div', { class: 'field' }, [
      el('label', { class: 'field__label', for: 'trip-name' }, [t('collections.name')]),
      el('p', { class: 'field__hint', id: 'trip-name-hint' }, [t('collections.nameHint')]),
      name,
      micFor(name, status),
    ]),
    start,
  ]);
  form.hidden = true;
  const back = el('a', { class: 'btn', href: '#home' }, [t('collections.back')]);
  screen(root, t('collections.title'), [list, form, status, back], { wide: true, skip: t('nav.skip') });

  status.textContent = t('collections.loading');
  const me = await getMe();
  if (me.status === 401) {
    status.textContent = t('collections.signedOut');
    status.after(el('a', { class: 'btn', href: '#signin' }, [t('home.signin')]));
    return;
  }
  if (!me.ok) { status.textContent = t('collections.offline'); return; }
  const profile = me.data.profiles[0]?.id;
  const res = await listCollections(profile);
  if (!res.ok) { status.textContent = t('collections.offline'); return; }
  status.textContent = '';
  for (const c of res.data.collections) {
    const isTrip = c.type === 'trip';
    const href = isTrip ? `#trip?id=${encodeURIComponent(c.id)}` : '#timeline';
    const title = c.type === 'life_story' && c.title === 'My story' ? t('collections.story') : c.title;
    list.append(el('li', {}, [el('a', { class: 'entry-link', href }, [
      el('span', { class: 'entry-link__date' }, [isTrip ? t('collections.trip') : t('collections.story')]),
      el('span', { class: 'entry-link__text' }, [title]),
    ])]));
  }
  if (!res.data.collections.some((c) => c.type === 'trip')) status.textContent = t('collections.empty');
  form.hidden = false;

  start.addEventListener('click', async () => {
    const title = name.value.trim();
    if (!title) { status.textContent = t('collections.needName'); name.focus(); return; }
    start.disabled = true;
    const made = await createCollection({ id: newEntryId(), title, type: 'trip', profile_id: profile });
    if (made.ok) {
      location.hash = `#trip?id=${encodeURIComponent(made.data.id)}`;
    } else {
      status.textContent = t('collections.failed');
      start.disabled = false;
    }
  });
}
