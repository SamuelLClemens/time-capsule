/**
 * Today timeline: the person's stories, newest event first, under the default "My story" collection. Stories
 * still waiting to upload (kept on this device) are listed first and marked. After a delete the screen shows an
 * Undo button that stays until it is used; there is no time limit and no confirm dialog.
 */
import { getMe, listCollections, listEntries, purgeEntry, undeleteEntry } from '../lib/api.js';
import { formatDate } from '../lib/dates.js';
import { getLanguage, t } from '../lib/i18n.js';
import { hasHiddenWords, listDrafts, ownerlessDrafts, syncDrafts } from '../lib/store.js';
import { claimPanel } from './signin.js';
import { accountId } from '../lib/account.js';
import { button, el, emblem, screen, statusLine } from '../lib/ui.js';

const PAGE = 100;

/** @type {(() => void) | null} */
let onSynced = null;
/** A one-time message for the next drawing of the screen (after a story was removed for good). */
let note = '';

/**
 * The entry the Undo button should bring back, from "#timeline?undo=ID".
 * @returns {string | null}  The id when it looks like one, else null.
 */
function undoId() {
  const id = new URLSearchParams(location.hash.split('?')[1] || '').get('undo');
  return id && /^[A-Za-z0-9_-]{16,64}$/.test(id) ? id : null;
}

/**
 * The small pictures of one story, loaded only when they come near the screen.
 * @param {string[]} ids  Photo ids, oldest first.
 * @returns {HTMLElement}
 */
function photoStrip(ids) {
  return el('span', { class: 'entry-link__photos' }, ids.map((id, i) => el('img', {
    class: 'entry-link__photo', loading: 'lazy', alt: `${t('photos.alt')} ${i + 1} ${t('photos.of')} ${ids.length}`, src: `/api/media/${encodeURIComponent(id)}`,
  })));
}

/**
 * One row of the list: the date, the first words, the photos, and an optional note.
 * @param {{ id: string, date: string, text: string, note?: string, photos?: string[] }} item
 * @returns {HTMLElement}
 */
function row(item) {
  const parts = [
    el('span', { class: 'entry-link__date' }, [formatDate(item.date, getLanguage())]),
    el('span', { class: 'entry-link__text' }, [item.text]),
  ];
  if (item.photos?.length) parts.push(photoStrip(item.photos));
  if (item.note) parts.push(el('span', { class: 'entry-link__note' }, [item.note]));
  return el('li', {}, [el('a', { class: 'entry-link', href: `#entry?id=${encodeURIComponent(item.id)}` }, parts)]);
}

/**
 * Draw the timeline.
 * @param {HTMLElement} root  The element that holds the screen.
 * @returns {Promise<void>}
 */
export async function render(root) {
  const status = statusLine();
  status.textContent = note;
  note = '';
  const list = el('ul', { class: 'entry-list' });
  const heading = el('h2', { class: 'section-title' }, [t('timeline.collection')]);
  heading.hidden = true; // only a collection the person named is worth a second heading under "My stories"
  const undo = undoId();
  /** @type {HTMLElement[]} */
  const bar = [];
  if (undo) {
    const back = button(t('timeline.undo'));
    back.addEventListener('click', async () => {
      back.disabled = true;
      const res = await undeleteEntry(undo);
      if (res.ok) {
        history.replaceState(null, '', '#timeline');
        await render(root);
      } else {
        back.disabled = false;
        status.textContent = t('timeline.undoFailed');
      }
    });
    const purge = button(t('timeline.purge'), { tone: 'danger' });
    purge.addEventListener('click', async () => {
      purge.disabled = true;
      const res = await purgeEntry(undo);
      if (res.ok || res.status === 404) {
        history.replaceState(null, '', '#timeline');
        note = t('timeline.purged');
        await render(root);
      } else {
        purge.disabled = false;
        status.textContent = t('timeline.purgeFailed');
      }
    });
    bar.push(el('div', { class: 'undo', role: 'status' }, [el('span', {}, [t('timeline.deleted')]), back, purge]));
  }

  const write = el('a', { class: 'btn btn--primary', href: '#entry' }, [t('timeline.write')]);
  const back = el('a', { class: 'btn', href: '#home' }, [t('signin.back')]);
  const more = button(t('timeline.more'));
  more.hidden = true;
  screen(root, t('timeline.title'), [...bar, write, heading, list, more, status, back], { wide: true, skip: t('nav.skip') });

  const drafts = listDrafts().filter((d) => d.kind === 'new');
  const shown = new Set(drafts.map((d) => d.id));
  for (const d of drafts) {
    const waits = accountId() && !d.owner ? t('claim.local') : t('timeline.waiting');
    list.append(row({ id: d.id, date: d.date, text: d.text, note: d.error ? t('timeline.notSent') : waits }));
  }

  status.textContent = t('timeline.loading');
  const me = await getMe();
  if (me.status === 401) {
    status.textContent = t('timeline.signedOut');
    status.after(el('a', { class: 'btn', href: '#signin' }, [t('home.signin')]));
    if (hasHiddenWords()) status.after(el('p', { class: 'status' }, [t('claim.hidden')]));
    if (!drafts.length) heading.hidden = true;
    return;
  }
  if (!me.ok) {
    status.textContent = t('timeline.offline');
    return;
  }
  // Here the words of nobody are offered every time, so "Not now" can be changed later.
  const ask = claimPanel(me.data.user, ownerlessDrafts(), () => render(root));
  if (ask && write.isConnected) {
    write.classList.remove('btn--primary'); // one main action: the question
    write.before(ask);
  }
  const profile = me.data.profiles[0]?.id;
  const [collections, first] = await Promise.all([listCollections(profile), listEntries({ profile, limit: PAGE })]);
  const mine = collections.ok ? collections.data.collections[0] : undefined;
  if (mine && !(mine.type === 'life_story' && mine.title === 'My story')) { heading.textContent = mine.title; heading.hidden = false; }
  if (!first.ok) {
    status.textContent = t('timeline.offline');
    return;
  }
  const pending = new Set(listDrafts().filter((d) => d.kind === 'edit').map((d) => d.id));
  /** @param {import('../lib/api.js').EntrySummary[]} entries */
  const add = (entries) => {
    for (const e of entries) {
      if (!shown.has(e.id)) list.append(row({ id: e.id, date: e.occurred_at, text: e.excerpt, photos: e.photos, note: pending.has(e.id) ? t('timeline.waiting') : undefined }));
    }
  };
  add(first.data.entries);
  status.textContent = '';
  if (!list.children.length) {
    status.textContent = t('timeline.empty');
    status.before(el('div', { class: 'empty-art' }, [emblem()])); // a picture and the next step, not only a line of text
  }
  let offset = first.data.entries.length;
  more.hidden = first.data.entries.length < PAGE;
  more.addEventListener('click', async () => {
    const next = await listEntries({ profile, limit: PAGE, offset });
    if (!next.ok) {
      status.textContent = t('timeline.offline');
      return;
    }
    add(next.data.entries);
    offset += next.data.entries.length;
    more.hidden = next.data.entries.length < PAGE;
  });

  if (onSynced) window.removeEventListener('tc:synced', onSynced);
  onSynced = () => { if (location.hash.startsWith('#timeline')) render(root); };
  window.addEventListener('tc:synced', onSynced);
  syncDrafts();
}
