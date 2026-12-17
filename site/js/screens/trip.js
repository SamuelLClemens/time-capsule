/**
 * A trip: one big "Now" button adds a note with the time, and the place only when the person has turned
 * "Keep my place" on (off by default; with it off no coordinates are read or stored). Notes are kept on this
 * device first and uploaded after (lib/store.js), so a trip with no signal loses nothing. The places are drawn as
 * a plain SVG plot (lib/tripmap.js) with the notes listed below it.
 */
import { getMe, listCollections, listEntries } from '../lib/api.js';
import { formatTime, today } from '../lib/dates.js';
import { currentPlace, placeOn, setPlaceOn } from '../lib/geo.js';
import { getLanguage, t } from '../lib/i18n.js';
import { listDrafts, newEntryId, saveDraft, syncDrafts } from '../lib/store.js';
import { tripMap } from '../lib/tripmap.js';
import { button, el, screen, statusLine } from '../lib/ui.js';
import { micFor, speakerFor } from '../lib/voice-ui.js';

/**
 * @typedef {Object} Note
 * @property {string} id
 * @property {string} text
 * @property {number} at  Seconds since 1970.
 * @property {number | null} lat
 * @property {number | null} lng
 * @property {boolean} waiting  Still on this device only.
 */

/**
 * @param {HTMLElement} root  The element that holds the screen.
 * @returns {Promise<void>}
 */
export async function render(root) {
  const id = new URLSearchParams(location.hash.split('?')[1] || '').get('id') || '';
  const lang = getLanguage();
  const status = statusLine();
  const back = el('a', { class: 'btn', href: '#collections' }, [t('trip.back')]);
  const missing = (/** @type {string} */ key) => screen(root, t('collections.trip'), [el('p', { class: 'status' }, [t(key)]), back], { skip: t('nav.skip') });
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(id)) { missing('trip.missing'); return; }

  const me = await getMe();
  if (me.status === 401) {
    screen(root, t('collections.trip'), [el('p', { class: 'status' }, [t('trip.signedOut')]), el('a', { class: 'btn btn--primary', href: '#signin' }, [t('home.signin')]), back], { skip: t('nav.skip') });
    return;
  }
  if (!me.ok) { missing('trip.offline'); return; }
  const profile = me.data.profiles[0]?.id;
  const cols = await listCollections(profile);
  if (!cols.ok) { missing('trip.offline'); return; }
  const trip = cols.data.collections.find((c) => c.id === id && c.type === 'trip');
  if (!trip) { missing('trip.missing'); return; }

  const note = /** @type {HTMLTextAreaElement} */ (el('textarea', { class: 'field__input', id: 'trip-note', rows: '3', 'aria-describedby': 'trip-note-hint' }));
  const now = button(t('trip.now'), { tone: 'primary' });
  now.classList.add('trip-now');
  const place = button('', {});
  const showPlace = () => {
    place.textContent = t(placeOn() ? 'trip.placeOn' : 'trip.placeOff');
    place.setAttribute('aria-pressed', String(placeOn()));
  };
  showPlace();
  place.addEventListener('click', () => { setPlaceOn(!placeOn()); showPlace(); });
  const map = el('section', { class: 'tripmap-wrap', 'aria-labelledby': 'trip-map-title' });
  const list = el('ul', { class: 'trip-points' });
  const listTitle = el('h2', { class: 'section-title', id: 'trip-points-title' }, [t('trip.pointsTitle')]);

  const controls = el('div', { class: 'trip-form' }, [
    el('div', { class: 'field' }, [
      el('label', { class: 'field__label', for: 'trip-note' }, [t('trip.noteLabel')]),
      el('p', { class: 'field__hint', id: 'trip-note-hint' }, [t('trip.noteHint')]),
      note, micFor(note, status), speakerFor(() => note.value, status),
    ]),
    now,
    el('div', { class: 'trip-place' }, [place, el('p', { class: 'field__hint' }, [t('trip.placeHint')])]),
  ]);
  screen(root, trip.title, [controls, status, map, listTitle, list, back], { wide: true, skip: t('nav.skip') });

  /** Draw the plot and the list from the server's notes plus the ones waiting on this device. */
  const draw = async () => {
    const res = await listEntries({ profile, collection: id, limit: 100 });
    /** @type {Map<string, Note>} */
    const notes = new Map();
    if (res.ok) {
      for (const e of res.data.entries) notes.set(e.id, { id: e.id, text: e.excerpt, at: e.created_at, lat: e.lat, lng: e.lng, waiting: false });
    } else if (res.status === 0) {
      status.textContent = status.textContent || t('trip.offline');
    }
    for (const d of listDrafts()) {
      if (d.collection === id && !notes.has(d.id)) notes.set(d.id, { id: d.id, text: d.text, at: d.notedAt ?? Math.floor(d.savedAt / 1000), lat: d.lat ?? null, lng: d.lng ?? null, waiting: true });
    }
    const all = [...notes.values()].sort((a, b) => a.at - b.at);
    const located = all.filter((n) => n.lat !== null && n.lng !== null);
    map.replaceChildren(el('h2', { class: 'section-title', id: 'trip-map-title' }, [t('trip.mapTitle')]));
    if (located.length) {
      map.append(tripMap(located.map((n) => ({ lat: /** @type {number} */ (n.lat), lng: /** @type {number} */ (n.lng) })), t('trip.mapLabel')), el('p', { class: 'field__hint' }, [t('trip.mapHelp')]));
    } else {
      map.append(el('p', { class: 'field__hint' }, [t('trip.mapEmpty')]));
    }
    list.replaceChildren(...all.map((n) => {
      const number = located.indexOf(n);
      const lead = number >= 0 ? `${number + 1}. ` : '';
      return el('li', {}, [el('a', { class: 'entry-link', href: `#entry?id=${encodeURIComponent(n.id)}` }, [
        el('span', { class: 'entry-link__date' }, [`${lead}${formatTime(n.at, lang)}`]),
        el('span', { class: 'entry-link__text' }, [n.text]),
        el('span', { class: 'entry-link__note' }, [`${t(number >= 0 ? 'trip.withPlace' : 'trip.noPlace')}${n.waiting ? `. ${t('trip.waiting')}` : ''}`]),
      ])]);
    }));
    if (!all.length) status.textContent = status.textContent || t('trip.empty');
  };

  now.addEventListener('click', async () => {
    now.disabled = true;
    const wantPlace = placeOn();
    /** @type {{ lat: number, lng: number } | null} */
    let here = null;
    if (wantPlace) {
      status.textContent = t('trip.finding');
      here = await currentPlace();
    }
    const entryId = newEntryId();
    saveDraft({
      id: entryId, kind: 'new', text: note.value.trim() || t('trip.defaultNote'), date: today(), language: lang, state: 'pending',
      collection: id, notedAt: Math.floor(Date.now() / 1000), ...(here ? { lat: here.lat, lng: here.lng } : {}),
    });
    note.value = '';
    const result = (await syncDrafts())[entryId];
    const words = { saved: here ? 'trip.savedPlace' : wantPlace ? 'trip.savedNoFix' : 'trip.savedNoPlace', offline: 'trip.savedHere', signedout: 'trip.signedOutSave', error: 'trip.saveError' }[result ?? 'offline'];
    status.textContent = t(words);
    await draw();
    now.disabled = false;
  });

  const onSynced = () => { if (location.hash.startsWith('#trip')) draw(); };
  window.addEventListener('tc:synced', onSynced, { once: true });
  await draw();
}
