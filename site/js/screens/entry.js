/**
 * Entry: write a story, give its date, change it later, delete it (with Undo on the timeline) and bring an
 * earlier version back. The words are kept on this device on every keystroke (lib/store.js) and uploaded when
 * the person presses Save, so nothing typed is lost to a reload, an update or a lost connection.
 * Photos are in entry-photos.js. The microphone and the read-aloud speaker are lib/voice-ui.js.
 */
import { deleteEntry, getEntry, getMe, listVersions, restoreVersion } from '../lib/api.js';
import { dateProblem, formatMoment, joinDate, monthNames, splitDate, today } from '../lib/dates.js';
import { validQuestion } from '../lib/ask.js';
import { signInAvailable } from '../lib/availability.js';
import { getLanguage, t } from '../lib/i18n.js';
import { land, seasideScreen } from '../lib/seaside.js';
import { adoptDraft, getDraft, heldDraft, isDurable, newEntryId, openNewDraft, removeDraft, saveDraft, syncDrafts } from '../lib/store.js';
import { claimPanel } from './signin.js';
import { button, el, statusLine } from '../lib/ui.js';
import { micFor, speakerFor } from '../lib/voice-ui.js';
import { photosSection } from './entry-photos.js';
import { aiSection } from './story-ai.js';

/**
 * A select with a first "not sure" choice.
 * @param {string} id  The element id.
 * @param {string} label  Visible label.
 * @param {string[]} options  The choices after "not sure", whose values are 1, 2, 3 and so on.
 * @param {string} blank  Text of the "not sure" choice.
 * @returns {{ box: HTMLElement, select: HTMLSelectElement }}
 */
function choice(id, label, options, blank) {
  const select = /** @type {HTMLSelectElement} */ (el('select', { class: 'field__input', id }));
  select.append(el('option', { value: '' }, [blank]));
  options.forEach((text, i) => select.append(el('option', { value: String(i + 1) }, [text])));
  return { box: el('div', { class: 'field' }, [el('label', { class: 'field__label', for: id }, [label]), select]), select };
}

/**
 * Draw the entry screen: a new entry, or the one named by "#entry?id=ID".
 * @param {HTMLElement} root  The element that holds the screen.
 * @returns {Promise<void>}
 */
export async function render(root) {
  const asked = new URLSearchParams(location.hash.split('?')[1] || '').get('id');
  let kept = asked ? getDraft(asked) : openNewDraft();
  const id = kept ? kept.id : (asked && /^[A-Za-z0-9_-]{16,64}$/.test(asked) ? asked : newEntryId());
  const status = statusLine();
  const back = el('a', { class: 'btn', href: '#timeline' }, [t('entry.back')]);
  const lang = getLanguage();

  // A draft made on a trip carries its trip, place and time along; saving from here must not drop them.
  const carry = kept ? { collection: kept.collection, lat: kept.lat, lng: kept.lng, notedAt: kept.notedAt } : {};
  // Once Save was pressed this is a story of its own, also while it waits on this device.
  let saved = !!kept && (!!kept.saved || kept.state === 'pending');
  let onServer = false;
  let serverText = '';
  let date = kept ? kept.date : today();
  let text = kept ? kept.text : '';
  let notice = kept ? t('entry.kept') : '';

  if (asked && !(kept && kept.kind === 'new')) {
    // A change from an earlier version, copied now: it may be uploaded and removed while the story is still loading.
    const found = kept ? undefined : heldDraft(id);
    const unsent = found?.kind === 'edit' && !found.owner ? { ...found } : undefined;
    const res = await getEntry(id);
    if (res.ok) {
      onServer = true;
      serverText = res.data.text;
      const earlier = kept ? undefined : adoptDraft(id) ?? unsent;
      if (earlier) { kept = earlier; saved = true; date = earlier.date; text = earlier.text; notice = t('entry.kept'); }
      if (!kept) { date = res.data.occurred_at; text = res.data.text; }
    } else if (res.status === 401 && !kept) {
      seasideScreen(root, t('entry.editTitle'), [el('p', { class: 'status' }, [t('entry.signedOut')]), el('a', { class: 'btn btn--primary', href: '#signin' }, [t('home.signin')]), back], { skip: t('nav.skip') });
      return;
    } else if (!kept) {
      seasideScreen(root, t('entry.editTitle'), [el('p', { class: 'status' }, [t(res.status === 404 ? 'entry.missing' : 'entry.offline')]), back], { skip: t('nav.skip') });
      return;
    } else onServer = kept.kind === 'edit';
  }

  const parts = splitDate(date);
  const year = /** @type {HTMLInputElement} */ (el('input', { class: 'field__input', id: 'year', type: 'text', inputmode: 'numeric', maxlength: '4', autocomplete: 'off' }));
  year.value = parts.y;
  const month = choice('month', t('entry.month'), monthNames(lang), t('entry.notSure'));
  month.select.value = parts.m;
  const day = choice('day', t('entry.day'), Array.from({ length: 31 }, (_, i) => String(i + 1)), t('entry.notSure'));
  day.select.value = parts.d;
  /** One message line under each date box; it is shown only while that box is wrong. */
  const errors = { year: el('p', { class: 'field__error', id: 'year-error', role: 'alert', hidden: '' }), month: el('p', { class: 'field__error', id: 'month-error', role: 'alert', hidden: '' }), day: el('p', { class: 'field__error', id: 'day-error', role: 'alert', hidden: '' }) };
  /** @type {Record<string, HTMLElement>} */
  const boxes = { year, month: month.select, day: day.select };
  month.box.append(errors.month);
  day.box.append(errors.day);
  /** Take every date message away (the person is changing the date). */
  const clearProblems = () => {
    for (const [kind, line] of Object.entries(errors)) {
      line.hidden = true;
      line.textContent = '';
      boxes[kind].removeAttribute('aria-invalid');
      boxes[kind].removeAttribute('aria-describedby');
    }
  };
  /**
   * Say which box of the date is wrong, next to that box, and move the keyboard there.
   * @param {'year'|'month'|'day'} kind
   */
  const showProblem = (kind) => {
    clearProblems();
    const line = errors[kind];
    line.textContent = t(`entry.bad${kind[0].toUpperCase()}${kind.slice(1)}`);
    line.hidden = false;
    boxes[kind].setAttribute('aria-invalid', 'true');
    boxes[kind].setAttribute('aria-describedby', line.id);
    boxes[kind].focus();
  };
  const area = /** @type {HTMLTextAreaElement} */ (el('textarea', { class: 'field__input story-input', id: 'story', rows: '10', 'aria-describedby': 'story-hint' }));
  area.value = text;
  /** Days can be chosen only once a month is chosen. */
  const syncDay = () => { day.select.disabled = !month.select.value; if (!month.select.value) day.select.value = ''; };
  syncDay();

  /** The hint under the writing area tells the truth about whether this device keeps the words. */
  const hint = el('p', { class: 'field__hint', id: 'story-hint' }, [t(isDurable() ? 'entry.storyHint' : 'entry.storyHintVolatile')]);
  /** @returns {string | null} The date the boxes give, or null when the year is not usable. */
  const readDate = () => joinDate({ y: year.value, m: month.select.value, d: day.select.value });
  /** Keep the words on this device. Called on every change; a date that is not usable yet keeps the last good one. */
  const keep = () => {
    syncDay();
    clearProblems();
    date = readDate() ?? date;
    if (!area.value.trim() && !onServer) { removeDraft(id); return; }
    saveDraft({ id, kind: onServer ? 'edit' : 'new', text: area.value, date, language: lang, state: 'open', saved, ...carry });
    hint.textContent = t(isDurable() ? 'entry.storyHint' : 'entry.storyHintVolatile');
  };
  for (const node of [year, month.select, day.select, area]) node.addEventListener('input', keep);

  const save = button(t('entry.save'), { tone: 'primary' });
  const another = el('a', { class: 'btn btn--primary', href: '#entry', hidden: '' }, [t('entry.another')]);
  const signin = el('a', { class: 'btn', href: '#signin', hidden: '' }, [t('home.signin')]);
  another.addEventListener('click', () => {
    // Words typed since a save on this device: that save promised the story would go online, so they go with it.
    if (onServer || heldDraft(id)?.state !== 'open') return;
    saveDraft({ id, kind: 'new', text: area.value, date, language: lang, state: 'pending', saved, ...carry });
    syncDrafts();
  });
  const photos = photosSection(id, status);
  const helper = aiSection({
    id, status,
    ensureSaved: async () => (area.value === serverText && onServer) || (await persist()) === 'saved',
    adopt: async (kept) => { area.value = kept; serverText = kept; removeDraft(id); await showVersions(); },
  });
  const versions = el('section', { class: 'versions', 'aria-labelledby': 'versions-title' });

  /** Show the version list (only for a story that is on the server). */
  const showVersions = async () => {
    versions.replaceChildren();
    if (!onServer) return;
    const res = await listVersions(id);
    if (!res.ok) return;
    versions.append(el('h2', { class: 'section-title', id: 'versions-title' }, [t('entry.versions')]), el('p', { class: 'field__hint' }, [t('entry.versionsHint')]));
    for (const v of res.data.versions) {
      const first = v.n === res.data.versions[0].n;
      const label = `${t('entry.version')} ${v.n}${first ? `, ${t('entry.current')}` : ''}${v.made_by === 'restore' ? `, ${t('entry.restoredFrom')}` : ''}`;
      const inner = [el('p', { class: 'version__text' }, [v.text]), speakerFor(() => v.text, status)];
      if (!first) {
        const bring = button(`${t('entry.restore')} (${t('entry.version')} ${v.n})`);
        bring.addEventListener('click', () => restore(v.n, bring));
        inner.push(bring);
      }
      versions.append(el('details', { class: 'version' }, [el('summary', {}, [`${label} - ${formatMoment(v.created_at, lang)}`]), ...inner]));
    }
  };

  /**
   * Upload what is typed and say how it went.
   * @returns {Promise<'saved'|'offline'|'signedout'|'error'|'held'|'invalid'>}
   */
  const persist = async () => {
    const when = readDate();
    const parts = { y: year.value, m: month.select.value, d: day.select.value };
    const problem = dateProblem(parts);
    if (!when || problem) { status.textContent = ''; showProblem(problem ?? 'year'); return 'invalid'; }
    if (!area.value.trim()) { status.textContent = t('entry.empty'); area.focus(); return 'invalid'; }
    date = when;
    saved = true;
    saveDraft({ id, kind: onServer ? 'edit' : 'new', text: area.value, date, language: lang, state: 'pending', saved, ...carry });
    // The page now has this story's own address, so "Tell another story" really leads to a new one.
    history.replaceState(null, '', `#entry?id=${encodeURIComponent(id)}`);
    status.textContent = t('entry.saving');
    const results = await syncDrafts();
    const result = results[id] ?? (heldDraft(id) ? 'offline' : 'saved');
    if (result === 'saved') {
      onServer = true;
      del.hidden = false;
      serverText = area.value;
      photos.refresh(true);
      helper.refresh(true);
    }
    return result;
  };

  save.addEventListener('click', async () => {
    save.disabled = true;
    const result = await persist();
    // Signed out: the invitation to sign in is made only while sign-in is switched on.
    const canSignIn = result === 'signedout' ? await signInAvailable() : true;
    const words = { saved: 'entry.saved', offline: 'entry.savedHere', signedout: canSignIn ? 'entry.savedSignedOut' : 'entry.savedDeviceOnly', error: 'entry.saveError', held: 'claim.held', invalid: '' }[result];
    // When this browser refuses to keep anything, a save that did not reach the server saved nothing: never say so.
    const lost = result !== 'saved' && result !== 'invalid' && !isDurable();
    if (words) status.textContent = t(lost ? 'entry.notKept' : words);
    signin.hidden = result !== 'signedout' || !canSignIn;
    // After a save the one filled button names the next step.
    if (!lost && result !== 'error' && result !== 'invalid') { another.hidden = false; save.classList.remove('btn--primary'); }
    if (result === 'saved') { notice = ''; await showVersions(); }
    if (result === 'held') await offer();
    save.disabled = false;
  });

  /** Words written signed out are sent only after a yes: ask, under the status line. */
  const offer = async () => {
    const me = await getMe();
    const draft = getDraft(id);
    if (!me.ok || !draft || draft.owner) return;
    root.querySelector('.claim')?.remove();
    const ask = claimPanel(me.data.user, [draft], () => render(root));
    if (!ask) return;
    save.classList.remove('btn--primary');
    another.classList.remove('btn--primary'); // one main action: the question
    status.after(ask);
  };

  /**
   * Bring an earlier version back as the newest one. Words typed since the last save are saved first.
   * @param {number} n  The version number.
   * @param {HTMLButtonElement} control  The button that was pressed.
   */
  const restore = async (n, control) => {
    control.disabled = true;
    if (area.value !== serverText && (await persist()) !== 'saved') { status.textContent = t('entry.saveFirst'); control.disabled = false; return; }
    const res = await restoreVersion(id, n);
    if (res.ok) {
      area.value = res.data.text;
      serverText = res.data.text;
      removeDraft(id);
      status.textContent = `${t('entry.restored')} ${n}`;
      await showVersions();
    } else {
      status.textContent = t('entry.restoreFailed');
      control.disabled = false;
    }
  };

  /** Delete the story; the timeline then offers Undo. */
  const remove = async () => {
    del.disabled = true;
    const res = await deleteEntry(id);
    if (res.ok) {
      removeDraft(id);
      location.hash = `#timeline?undo=${encodeURIComponent(id)}`;
    } else {
      status.textContent = t('entry.deleteFailed');
      del.disabled = false;
    }
  };
  const del = button(t('entry.delete'), { tone: 'danger' });
  del.hidden = !onServer;
  del.addEventListener('click', remove);

  const when = el('fieldset', { class: 'when' }, [
    el('legend', { class: 'field__label' }, [t('entry.when')]),
    el('p', { class: 'field__hint' }, [t('entry.whenHint')]),
    el('div', { class: 'when__row' }, [el('div', { class: 'field' }, [el('label', { class: 'field__label', for: 'year' }, [t('entry.year')]), year, errors.year]), month.box, day.box]),
  ]);
  const asking = asked ? null : validQuestion(new URLSearchParams(location.hash.split('?')[1] || '').get('ask'));
  const story = el('div', { class: 'field' }, [
    ...(asking ? [el('p', { class: 'ask__text', id: 'ask-line' }, [`${t('ask.title')}: ${t(`ask.q${asking}`)}`]), speakerFor(() => t(`ask.q${asking}`), status)] : []),
    el('label', { class: 'field__label', for: 'story' }, [t('entry.story')]),
    hint,
    area,
    micFor(area, status),
    speakerFor(() => area.value, status),
  ]);
  if (notice) status.textContent = notice;

  // The writing area comes first and takes the keyboard at once on a new story; the date (already today) follows it.
  seasideScreen(root, t(asked ? 'entry.editTitle' : 'entry.newTitle'), [story, when, land([save, another, signin]), status, helper.node, photos.node, del, versions, back], { skip: t('nav.skip') });
  if (!asked) area.focus();
  await showVersions();
  await photos.refresh(onServer);
  await helper.refresh(onServer);
}
