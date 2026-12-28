/**
 * The photos part of the entry screen: add pictures to a saved story, see them with their dates, remove one.
 * A photo needs a story on the server (it belongs to it), so before the first save this part only says so.
 * The browser reads the date and place from the original, then uploads a resized copy with no hidden details
 * (lib/photos.js). The place is sent only when the person ticks the box, which is off by default, and the box is
 * absent for a child's profile. A photo that cannot be sent yet waits on this device; one the server refuses is shown, never dropped silently.
 */
import { lastAccountId } from '../lib/account.js';
import { dropRefused, keepsPhoto, queuePhoto, retryPhotos, waitingPhotos } from '../lib/photo-queue.js';
import { deletePhoto, getEntry, getMe, listPhotos, uploadPhoto } from '../lib/api.js';
import { getLanguage, t } from '../lib/i18n.js';
import { preparePhoto } from '../lib/photos.js';
import { newEntryId } from '../lib/store.js';
import { button, el } from '../lib/ui.js';

/** The server's limit per story (functions/_lib/media.js MAX_PHOTOS_PER_ENTRY). */
const MAX_PER_STORY = 20;

/**
 * @param {string} entryId  The story's id.
 * @param {HTMLElement} status  The screen's status line (spoken by assistive technology).
 * @returns {{ node: HTMLElement, refresh: (saved: boolean, onDevice?: boolean) => Promise<void> }}
 */
export function photosSection(entryId, status) {
  const node = el('section', { class: 'photos', 'aria-labelledby': 'photos-title' });
  const grid = el('ul', { class: 'photos__grid' });
  const file = /** @type {HTMLInputElement} */ (el('input', { type: 'file', accept: 'image/*', multiple: '', hidden: '', id: 'photo-file' }));
  const add = button(t('photos.add'));
  const tick = /** @type {HTMLInputElement} */ (el('input', { type: 'checkbox', id: 'photo-place' }));
  const tickRow = el('div', {}, [
    el('label', { class: 'photos__tick', for: 'photo-place' }, [tick, t('photos.place')]),
    el('p', { class: 'field__hint' }, [t('photos.placeHint')]),
  ]);
  tickRow.hidden = true;
  let allowPlace = false;
  let known = 0;
  const owner = lastAccountId(); // the story on screen belongs to this account

  add.addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const chosen = Array.from(file.files ?? []);
    file.value = '';
    if (!chosen.length) return;
    add.disabled = true;
    let failed = false;
    for (let i = 0; i < chosen.length; i++) {
      if (known >= MAX_PER_STORY) { status.textContent = t('photos.tooMany'); failed = true; break; }
      status.textContent = `${t('photos.adding')} ${i + 1} ${t('photos.of')} ${chosen.length}`;
      const prepared = await preparePhoto(chosen[i]);
      if (!prepared) { status.textContent = t('photos.unreadable'); failed = true; continue; }
      const { facts } = prepared;
      const place = allowPlace && tick.checked && facts.lat !== null && facts.lng !== null ? { lat: facts.lat, lng: facts.lng } : null;
      const photoId = newEntryId();
      const res = await uploadPhoto({ id: photoId, entryId, blob: prepared.blob, takenAt: facts.takenAt, place }, owner);
      if (res.ok) known += 1;
      else if (keepsPhoto(res.status) && await queuePhoto({ id: photoId, entryId, blob: prepared.blob, takenAt: facts.takenAt, place }, owner)) {
        known += 1; // a waiting photo takes a place too
        status.textContent = t('photos.queued'); failed = true; // kept on this device, uploaded later
      } else { status.textContent = t('photos.failed'); failed = true; }
    }
    if (!failed) status.textContent = t('photos.added');
    await show();
    add.disabled = false;
  });

  let held = 0; // photos the server holds, as last listed

  /** Draw the photos the server holds for this story, and those still on this device. */
  const show = async () => {
    const res = await listPhotos(entryId);
    const onDevice = await waitingPhotos(entryId);
    const refused = onDevice.filter((p) => p.refused).length;
    const waiting = onDevice.length - refused;
    if (res.ok) held = res.data.photos.length;
    known = held + waiting;
    grid.replaceChildren();
    if (waiting) grid.append(el('li', {}, [el('p', { class: 'field__hint', role: 'status' }, [`${t('photos.waiting')} ${waiting}`])]));
    if (refused) {
      const again = button(t('photos.retry'));
      const discard = button(t('photos.discard'), { tone: 'danger' });
      again.addEventListener('click', async () => { again.disabled = true; await retryPhotos(entryId); await show(); });
      discard.addEventListener('click', async () => { discard.disabled = true; await dropRefused(entryId); await show(); });
      grid.append(el('li', {}, [el('p', { class: 'field__hint', role: 'alert' }, [`${t('photos.refused')} ${refused}`]), again, discard]));
    }
    if (!res.ok) { grid.append(el('li', {}, [el('p', { class: 'field__hint' }, [t('photos.listFailed')])])); return; }
    if (!held) grid.append(el('li', {}, [el('p', { class: 'field__hint' }, [t('photos.none')])]));
    res.data.photos.forEach((p, i) => {
      const when = p.taken_at ? `${t('photos.taken')}: ${new Intl.DateTimeFormat(getLanguage(), { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(p.taken_at))}` : '';
      const img = el('img', { class: 'photo__img', src: `/api/media/${encodeURIComponent(p.id)}`, alt: `${t('photos.alt')} ${i + 1}${p.taken_at ? `, ${p.taken_at}` : ''}`, loading: 'lazy', width: String(p.width), height: String(p.height) });
      const drop = button(`${t('photos.remove')} (${i + 1})`);
      drop.addEventListener('click', async () => {
        drop.disabled = true;
        const done = await deletePhoto(p.id);
        status.textContent = t(done.ok ? 'photos.removed' : 'photos.removeFailed');
        if (done.ok) await show(); else drop.disabled = false;
      });
      grid.append(el('li', { class: 'photo' }, [img, ...(when ? [el('p', { class: 'photo__when' }, [when])] : []), drop]));
    });
  };

  window.addEventListener('tc:photos-synced', () => { if (node.isConnected) show(); });

  /**
   * Show the right state: a hint before the first save, the photos after it.
   * @param {boolean} saved  True when the story is on the server.
   * @param {boolean} [onDevice]  True when it was saved, but so far on this device only.
   */
  const refresh = async (saved, onDevice = false) => {
    node.replaceChildren(el('h2', { class: 'section-title', id: 'photos-title' }, [t('photos.title')]));
    if (!saved) { node.append(el('p', { class: 'field__hint' }, [t(onDevice ? 'photos.deviceOnly' : 'photos.saveFirst')])); return; }
    node.append(el('p', { class: 'field__hint' }, [t('photos.hint')]));
    // The place box exists only for an adult profile; any doubt leaves it out.
    const [entry, me] = await Promise.all([getEntry(entryId), getMe()]);
    const profile = entry.ok && me.ok ? me.data.profiles.find((p) => p.id === entry.data.profile_id) : null;
    allowPlace = !!profile && profile.kind === 'adult';
    tickRow.hidden = !allowPlace;
    node.append(add, file, tickRow, grid);
    await show();
  };
  return { node, refresh };
}
