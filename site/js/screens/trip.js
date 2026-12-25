/**
 * A trip: one big "Now" button adds a note with the time, and the place only when the person has turned
 * "Keep my place" on (off by default; with it off no coordinates are read or stored). Notes are kept on this
 * device first and uploaded after (lib/store.js), so a trip with no signal loses nothing. The places are drawn as
 * a plain SVG plot (lib/tripmap.js) with the notes listed below it.
 */
import { accountId } from '../lib/account.js';
import { getMe, listCollections, listEntries } from '../lib/api.js';
import { dayOf, formatDate, formatTime, today } from '../lib/dates.js';
import { currentPlace, placeOn, setPlaceOn } from '../lib/geo.js';
import { getLanguage, t } from '../lib/i18n.js';
import { listDrafts, newEntryId, removeDraft, saveDraft, syncDrafts } from '../lib/store.js';
import { tripMap } from '../lib/tripmap.js';
import { button, el, screen, statusLine } from '../lib/ui.js';
import { micFor, speakerFor } from '../lib/voice-ui.js';

/**
 * @typedef {Object} Note
 * @property {string} id
 * @property {string} text
 * @property {string} date  The day of the note (YYYY, YYYY-MM or YYYY-MM-DD); the person can change it.
 * @property {number} at  Seconds since 1970 when the note was made.
 * @property {number | null} lat
 * @property {number | null} lng
 * @property {'' | 'trip.waiting' | 'timeline.notSent' | 'claim.local'} waiting  What to say about a note that is still on this device only.
 */

const PAGE = 100;

/** @type {(() => void) | null} */
let onSynced = null;

/**
 * When a note was made, in words: the day and the time, or the day alone when the person gave the note another date.
 * @param {Note} note
 * @param {string} lang  A language code.
 * @returns {string}
 */
function moment(note, lang) {
  const day = formatDate(note.date, lang);
  return note.date === dayOf(new Date(note.at * 1000)) ? `${day}, ${formatTime(note.at, lang)}` : day;
}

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
  // Words in the box are kept on this device as they are typed. A draft without a time is still in the box; one with
  // a time was already noted (and may be open on the entry screen).
  const inBox = listDrafts().find((d) => (d.owner ?? null) === accountId() && d.collection === id && d.kind === 'new' && d.state === 'open' && d.notedAt === undefined);
  let boxId = inBox ? inBox.id : newEntryId();
  note.value = inBox ? inBox.text : '';
  note.addEventListener('input', () => {
    if (note.value.trim()) saveDraft({ id: boxId, kind: 'new', text: note.value, date: today(), language: lang, state: 'open', collection: id });
    else removeDraft(boxId);
  });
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

  /** The server's notes as last read, so a lost connection does not empty the list. @type {Note[]} */
  let known = [];
  let drawing = 0;

  /**
   * Every note of the trip on the server, page by page.
   * @returns {Promise<Note[] | null>}  Null when the server could not be read to the end.
   */
  const readAll = async () => {
    /** @type {Note[]} */
    const read = [];
    for (let offset = 0; ; offset += PAGE) {
      const res = await listEntries({ profile, collection: id, limit: PAGE, offset });
      if (!res.ok) return null;
      for (const e of res.data.entries) read.push({ id: e.id, text: e.excerpt, date: e.occurred_at, at: e.created_at, lat: e.lat, lng: e.lng, waiting: '' });
      if (res.data.entries.length < PAGE) return read;
    }
  };

  /** Draw the plot and the list from the server's notes plus the ones waiting on this device. */
  const draw = async () => {
    drawing += 1;
    const turn = drawing;
    const read = await readAll();
    if (turn !== drawing) return; // a newer drawing has begun
    if (read) known = read;
    else status.textContent = status.textContent || t('trip.offline');
    const notes = new Map(known.map((n) => [n.id, n]));
    for (const d of listDrafts()) {
      if (d.collection !== id || d.id === boxId || notes.has(d.id)) continue;
      notes.set(d.id, { id: d.id, text: d.text, date: d.date, at: d.notedAt ?? Math.floor(d.savedAt / 1000), lat: d.lat ?? null, lng: d.lng ?? null, waiting: d.error ? 'timeline.notSent' : accountId() && !d.owner ? 'claim.local' : 'trip.waiting' });
    }
    const all = [...notes.values()].sort((a, b) => (a.date === b.date ? a.at - b.at : a.date < b.date ? -1 : 1));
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
        el('span', { class: 'entry-link__date' }, [`${lead}${moment(n, lang)}`]),
        el('span', { class: 'entry-link__text' }, [n.text]),
        el('span', { class: 'entry-link__note' }, [`${t(number >= 0 ? 'trip.withPlace' : 'trip.noPlace')}${n.waiting ? `. ${t(n.waiting)}` : ''}`]),
      ])]);
    }));
    if (!all.length) status.textContent = status.textContent || t('trip.empty');
  };

  now.addEventListener('click', async () => {
    now.disabled = true;
    note.readOnly = true; // finding the place can take a while; until it is done the words stay in the box and its draft
    const notedAt = Math.floor(Date.now() / 1000);
    const wantPlace = placeOn();
    /** @type {{ lat: number, lng: number } | null} */
    let here = null;
    if (wantPlace) {
      status.textContent = t('trip.finding');
      here = await currentPlace();
    }
    const entryId = boxId;
    saveDraft({
      id: entryId, kind: 'new', text: note.value.trim() || t('trip.defaultNote'), date: today(), language: lang, state: 'pending',
      collection: id, notedAt, ...(here ? { lat: here.lat, lng: here.lng } : {}),
    });
    boxId = newEntryId();
    note.value = '';
    note.readOnly = false;
    const result = (await syncDrafts())[entryId];
    const words = { saved: here ? 'trip.savedPlace' : wantPlace ? 'trip.savedNoFix' : 'trip.savedNoPlace', offline: 'trip.savedHere', signedout: 'trip.signedOutSave', error: 'trip.saveError', held: 'claim.held' }[result ?? 'offline'];
    status.textContent = t(words);
    await draw();
    now.disabled = false;
  });

  if (onSynced) window.removeEventListener('tc:synced', onSynced);
  onSynced = () => { if (root.contains(list)) draw(); };
  window.addEventListener('tc:synced', onSynced);
  await draw();
}
