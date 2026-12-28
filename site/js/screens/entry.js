/**
 * Entry: write a story, give its date, change it later, delete it (with Undo on the timeline) and bring an
 * earlier version back. The words are kept on this device on every keystroke (lib/store.js) and uploaded when
 * the person presses Save, so nothing typed is lost to a reload, an update or a lost connection.
 * A saved story opens to read (entry-read.js); the writing screen shows when the person asks for it, or when
 * unsaved words or an open question wait.
 * A new story starts with today's date. Changing only the year turns month and day into "not sure", so a day the
 * person never gave is not saved; a month or day they chose stays.
 * Photos are in entry-photos.js. The microphone and the read-aloud speaker are lib/voice-ui.js.
 */
import { lastAccountId } from '../lib/account.js';
import { deleteEntry, getEntry, getMe, listVersions, nextPoint, restoreVersion } from '../lib/api.js';
import { dateProblem, formatMoment, joinDate, monthNames, splitDate, today } from '../lib/dates.js';
import { validQuestion } from '../lib/ask.js';
import { signInAvailable } from '../lib/availability.js';
import { getLanguage, t } from '../lib/i18n.js';
import { land, seasideScreen } from '../lib/seaside.js';
import { stopSpeaking } from '../lib/speak.js';
import { adoptDraft, getDraft, heldDraft, isDurable, newEntryId, openNewDraft, removeDraft, retryLater, saveDraft, settleDrafts, syncDrafts } from '../lib/store.js';
import { claimPanel } from './signin.js';
import { button, el, statusLine } from '../lib/ui.js';
import { micFor, speakerFor } from '../lib/voice-ui.js';
import { photosSection } from './entry-photos.js';
import { aiSection } from './story-ai.js';
import { readView } from './entry-read.js';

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
  // A reply that arrives after the person has moved on must not repaint the screen they are on.
  let left = false;
  window.addEventListener('hashchange', () => { left = true; }, { once: true });

  // A draft made on a trip carries its trip, place and time along; saving from here must not drop them.
  const carry = kept ? { collection: kept.collection, lat: kept.lat, lng: kept.lng, notedAt: kept.notedAt } : {};
  // Once Save was pressed this is a story of its own, also while it waits on this device.
  let saved = !!kept && (!!kept.saved || kept.state === 'pending');
  let onServer = false;
  let serverText = '';
  let serverDate = '';
  let date = kept ? kept.date : today();
  let text = kept ? kept.text : '';
  let notice = kept ? t('entry.kept') : '';
  let storyLang = kept?.language ?? lang;
  // Today's date while month and day are only that default, otherwise empty. Only a new story that Save has not
  // accepted can carry it: a saved story, a trip note and a draft without the mark hold a date that counts as given.
  const marked = kept?.kind === 'new' && kept.state === 'open' && !kept.saved && !kept.collection && !kept.notedAt ? kept.dateGuess ?? '' : '';
  let guess = !kept && !asked ? date : /^\d{4}-\d{2}-\d{2}$/.test(marked) ? marked : '';
  /** Says, right under the date boxes, what a changed year did to month and day. Empty until then. */
  const dateNote = el('p', { class: 'field__hint when__note', id: 'date-note', role: 'status' });
  // A point to check that is still open is shown in the writing screen, so the story does not open to read.
  let openPoint = false;
  // The server could not say whether a point waits: act as if one may.
  let unsure = false;

  if (asked && !(kept && kept.kind === 'new')) {
    // A change from an earlier version, copied now: it may be uploaded and removed while the story is still loading.
    const found = kept ? undefined : heldDraft(id);
    const unsent = found?.kind === 'edit' && !found.owner ? { ...found } : undefined;
    const [res, point] = await Promise.all([getEntry(id), nextPoint(id)]);
    if (left) return;
    unsure = res.ok && !point.ok && point.status !== 404;
    openPoint = unsure || (res.ok && point.ok && !!point.data.point);
    if (res.ok) {
      onServer = true;
      serverText = res.data.text;
      serverDate = res.data.occurred_at;
      storyLang = res.data.language ?? storyLang;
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
  if (unsure && !notice) notice = t('storyai.unavailable');

  // Reading is safe only when nothing typed waits to be saved: a change not yet uploaded, a refused draft and words
  // that still need a yes all open the writing screen. A new story saved on this device only is read from its draft.
  const reads = onServer
    ? !kept && !openPoint
    : !!kept && kept.kind === 'new' && kept.state === 'pending' && !kept.error && !(lastAccountId() && !kept.owner);
  // A story that was already saved when it was opened goes back to reading after Save; a new one stays put.
  const cameSaved = !!asked && (onServer || saved);
  /** The last thing the status line said about a save, so it is changed only while it still says that. */
  let said = '';
  // A Save found no connection, so the story is promised to go online later: words typed from then on go with it.
  // Never for words written signed out, which are sent only after a yes.
  // Read from the draft as it is now: a background upload may have sent it while this screen was loading.
  const waits = getDraft(id);
  let promised = !!waits && (waits.state === 'pending' || !!waits.promised) && !waits.error && !!waits.owner;
  /** The words of the last Save that found no connection: they still go if the box is emptied and left. */
  let owed = promised ? waits?.promised ?? waits?.text ?? '' : '';
  /** True while Save waits for its reply: what is typed then is not part of it. */
  let saving = false;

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
  const storyError = el('p', { class: 'field__error', id: 'story-error', hidden: '' });
  /** Take the message of an empty Save away. */
  const clearStoryError = () => {
    storyError.hidden = true;
    area.removeAttribute('aria-invalid');
    area.setAttribute('aria-describedby', 'story-hint');
  };
  /** @returns {boolean} True when what is in the boxes may wait for upload without another press of Save. */
  const mayWait = () => promised && !!area.value.trim() && !dateProblem({ y: year.value, m: month.select.value, d: day.select.value });
  /** Keep the words on this device. Called on every change; a date that is not usable yet keeps the last good one. */
  const keep = () => {
    syncDay();
    clearProblems();
    clearStoryError();
    date = readDate() ?? date;
    const was = onDevice();
    const mark = guess ? { dateGuess: guess } : {};
    const emptied = !area.value.trim() && !onServer;
    const error = heldDraft(id)?.error;
    if (error) promised = false; // the server refused it: only Save sends it again
    const wait = mayWait();
    // Held back only by what is on screen: the draft remembers the promise, for when the person leaves.
    const held = promised && !wait && owed ? { promised: owed } : {};
    // A new story emptied is removed; the promise still stands for words typed after it.
    if (emptied) removeDraft(id); else saveDraft({ id, kind: onServer ? 'edit' : 'new', text: area.value, date, language: lang, state: wait ? 'pending' : 'open', saved, ...carry, ...mark, ...held, ...(error ? { error } : {}) });
    // The date or the box may have been unusable when the connection came back: make sure another try is due.
    if (!emptied && mayWait()) retryLater();
    // The photos hint and the line about the save must stay true when the words leave this device, or come back.
    if (!onServer && onDevice() !== was) photos.refresh(false, onDevice());
    if (emptied) { if (said && status.textContent === said) status.textContent = ''; return; }
    hint.textContent = t(isDurable() ? 'entry.storyHint' : 'entry.storyHintVolatile');
  };
  /** The year alone was changed: month and day are not sure, or today's again when today's year is typed back. */
  const followYear = () => {
    const usable = guess && joinDate({ y: year.value, m: '', d: '' });
    if (!usable) return;
    const first = splitDate(guess);
    const [m, d] = usable === first.y ? [first.m, first.d] : ['', ''];
    if (month.select.value === m && day.select.value === d) return;
    month.select.value = m;
    day.select.value = d;
    // Said once, when the boxes change, so a screen reader user learns of it.
    /**
     * @param {string} label  The i18n key of the box's label.
     * @param {HTMLSelectElement} box  The box.
     * @returns {string} The box and what it now shows, as one sentence.
     */
    const boxLine = (label, box) => `${t(label)}: ${box.selectedOptions[0].textContent}.`;
    dateNote.textContent = `${boxLine('entry.month', month.select)} ${boxLine('entry.day', day.select)}`;
  };
  /** The person chose a month or a day: from now on it is theirs. */
  const chose = () => {
    guess = '';
    dateNote.textContent = '';
  };
  // These run before keep(), so it reads the boxes as they now stand.
  year.addEventListener('input', followYear);
  month.select.addEventListener('input', chose);
  day.select.addEventListener('input', chose);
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
    ensureSaved: async () => (area.value === serverText && onServer) || ((await persist()) === 'saved' && area.value === serverText),
    hold: () => hold(),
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
   * Call before a request that changes the story's words goes out, then give what it returns the words of the reply.
   * Words typed meanwhile, or before the press and never sent, stay in the box and in their draft.
   * @returns {(words: string) => Promise<void>}
   */
  const hold = () => {
    const before = serverText;
    return async (words) => {
      if (area.value === before) area.value = words;
      serverText = words;
      // The draft goes only when it holds nothing of its own; a date changed on this device stays with the new words.
      const draft = heldDraft(id);
      if (draft && draft.text === before) {
        if (draft.date === serverDate) removeDraft(id);
        else saveDraft({ ...draft, text: words });
      }
      await showVersions();
    };
  };

  /** @returns {boolean} True when the story was saved and this device keeps it, but the server does not have it. */
  const onDevice = () => saved && !onServer && isDurable() && !!heldDraft(id);

  /**
   * Upload what is typed and say how it went.
   * @returns {Promise<'saved'|'offline'|'signedout'|'error'|'held'|'invalid'>}
   */
  const persist = async () => {
    const when = readDate();
    const parts = { y: year.value, m: month.select.value, d: day.select.value };
    const problem = dateProblem(parts);
    if (!when || problem) { status.textContent = ''; showProblem(problem ?? 'year'); return 'invalid'; }
    if (!area.value.trim()) {
      // The reason stands right above the box, and both are brought into view from wherever Save was pressed.
      status.textContent = t('entry.empty');
      storyError.textContent = t('entry.empty');
      storyError.hidden = false;
      area.setAttribute('aria-invalid', 'true');
      area.setAttribute('aria-describedby', 'story-error story-hint');
      area.focus({ preventScroll: true });
      storyError.scrollIntoView({ block: 'center' });
      return 'invalid';
    }
    date = when;
    saved = true;
    guess = ''; // Save accepted the date: from here a corrected year keeps month and day
    dateNote.textContent = '';
    const sent = area.value; // what goes to the server: more may be typed before the reply
    saveDraft({ id, kind: onServer ? 'edit' : 'new', text: area.value, date, language: lang, state: 'pending', saved, ...carry });
    // The page now has this story's own address, so "Tell another story" really leads to a new one.
    history.replaceState(null, '', `#entry?id=${encodeURIComponent(id)}`);
    status.textContent = t('entry.saving');
    promised = false;
    saving = true;
    const results = await syncDrafts();
    saving = false;
    const result = results[id] ?? (heldDraft(id) ? 'offline' : 'saved');
    const draft = heldDraft(id);
    promised = result === 'offline' && !!draft?.owner;
    owed = promised ? sent : '';
    // Words typed while the reply was awaited are part of the same promise.
    if (promised && draft && draft.state === 'open') saveDraft(mayWait() ? { ...draft, state: 'pending' } : { ...draft, promised: owed });
    // The person left while the reply was on its way: nothing on that screen holds the words back now.
    if (left && settleDrafts(id)) syncDrafts();
    if (result === 'saved') {
      onServer = true;
      del.hidden = false;
      serverText = sent;
      serverDate = when;
      photos.refresh(true);
      helper.refresh(true);
    } else if (!onServer) photos.refresh(false, onDevice());
    return result;
  };

  /**
   * A waiting story reached the server, or was refused, while this screen is open: the screen says so.
   * @param {Event} event  "tc:synced", with the outcome per draft id as its detail.
   */
  const synced = (event) => {
    if (!promised || saving) return;
    // The server has the words of the last Save now: an older text must never go over newer ones.
    if (/** @type {CustomEvent} */ (event).detail?.[id] === 'saved') owed = '';
    const draft = heldDraft(id);
    if (draft?.error) {
      promised = false;
      status.textContent = said = t(isDurable() ? 'entry.saveError' : 'entry.notKept');
      another.hidden = true;
      save.classList.add('btn--primary');
      return;
    }
    if (draft && draft.kind !== 'edit') return; // another story was sent, not this one
    if (!draft && !area.value.trim()) return;
    onServer = true;
    del.hidden = false;
    if (draft) return; // newer words still wait
    promised = false;
    serverText = area.value;
    serverDate = readDate() ?? date;
    photos.refresh(true);
    helper.refresh(true);
    if (said && status.textContent === said) status.textContent = said = t('entry.saved');
    showVersions();
  };
  window.addEventListener('tc:synced', synced);
  window.addEventListener('hashchange', () => {
    window.removeEventListener('tc:synced', synced);
    if (settleDrafts(id)) syncDrafts();
  }, { once: true });

  save.addEventListener('click', async () => {
    save.disabled = true;
    const sent = area.value;
    const sentDate = readDate();
    const result = await persist();
    // Signed out: the invitation to sign in is made only while sign-in is switched on.
    const canSignIn = result === 'signedout' ? await signInAvailable() : true;
    if (left) return;
    // Words or a date changed while the reply was on its way are on this device, not yet on the server.
    const newer = result === 'saved' && (area.value !== sent || readDate() !== sentDate);
    const words = newer ? 'entry.savedSignedOut' : { saved: 'entry.saved', offline: 'entry.savedHere', signedout: canSignIn ? 'entry.savedSignedOut' : 'entry.savedDeviceOnly', error: 'entry.saveError', held: 'claim.held', invalid: '' }[result];
    // When this browser refuses to keep anything, a save that did not reach the server saved nothing: never say so.
    const lost = (newer || (result !== 'saved' && result !== 'invalid')) && !isDurable();
    if (words) status.textContent = said = t(lost ? 'entry.notKept' : words);
    signin.hidden = result !== 'signedout' || !canSignIn;
    // After a save the one filled button names the next step.
    if (!lost && !newer && result !== 'error' && result !== 'invalid') { another.hidden = false; save.classList.remove('btn--primary'); }
    if (result === 'saved') {
      notice = '';
      // Back to reading only when nothing is left to do here: no newer words, no microphone, and nothing from the helper.
      if (cameSaved && !newer && !unsure && !helper.pending() && !root.querySelector('.voice__btn--on, .claim')) {
        date = readDate() ?? date;
        mountRead(t('entry.saved')).focus();
        // The next change starts from the writing screen as it first was.
        save.classList.add('btn--primary');
        another.hidden = true;
        save.disabled = false;
        return;
      }
      await showVersions();
    }
    if (result === 'held') await offer();
    save.disabled = false;
  });

  /** Words written signed out are sent only after a yes: ask, under the status line. */
  const offer = async () => {
    const me = await getMe();
    const draft = getDraft(id);
    if (!me.ok || !draft || draft.owner) return;
    root.querySelector('.claim')?.remove();
    const ask = claimPanel(me.data.user, [draft], () => { if (!left) render(root); });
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
    if (area.value !== serverText && ((await persist()) !== 'saved' || area.value !== serverText)) { status.textContent = t('entry.saveFirst'); control.disabled = false; return; }
    const adopt = hold();
    const res = await restoreVersion(id, n);
    if (res.ok) {
      await adopt(res.data.text);
      status.textContent = `${t('entry.restored')} ${n}`;
    } else {
      status.textContent = t('entry.restoreFailed');
      control.disabled = false;
    }
  };

  /** Delete the story; the timeline then offers Undo. */
  const remove = async () => {
    del.disabled = true;
    const carried = JSON.stringify(heldDraft(id));
    const res = await deleteEntry(id);
    if (res.ok) {
      // Words written after the press were not part of it: their draft stays.
      if (JSON.stringify(heldDraft(id)) === carried) removeDraft(id);
      // Always to the Undo offer, from any screen: without it the deletion cannot be taken back.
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
    el('div', { class: 'when__row' }, [el('div', { class: 'field' }, [el('label', { class: 'field__label', for: 'year' }, [t('entry.year')]), year, errors.year]), month.box, day.box]), dateNote,
  ]);
  const asking = asked ? null : validQuestion(new URLSearchParams(location.hash.split('?')[1] || '').get('ask'));
  const story = el('div', { class: 'field' }, [
    ...(asking ? [el('p', { class: 'ask__text', id: 'ask-line' }, [`${t('ask.title')}: ${t(`ask.q${asking}`)}`]), speakerFor(() => t(`ask.q${asking}`), status)] : []),
    el('label', { class: 'field__label', for: 'story' }, [t(asked ? 'entry.words' : 'entry.story')]),
    hint,
    storyError,
    area,
    micFor(area, status),
    speakerFor(() => area.value, status),
  ]);
  if (notice) status.textContent = notice;

  /**
   * A part of the writing screen that stays closed until asked for.
   * @param {string} name  Its class.
   * @param {string} title  Its words, already translated.
   * @param {HTMLElement} part  What it holds.
   */
  const fold = (name, title, part) => el('details', { class: `fold ${name}` }, [el('summary', {}, [title]), part]);
  const helperFold = /** @type {HTMLDetailsElement} */ (fold('fold--ai', t('storyai.title'), helper.node));
  helperFold.open = openPoint;
  const folds = [helperFold, fold('fold--photos', t('photos.title'), photos.node), fold('fold--versions', t('entry.versions'), versions)];

  /**
   * The writing screen. The writing area comes first and takes the keyboard at once on a new story; the date
   * (already today) follows it.
   * @param {boolean} write  Put the keyboard into the writing area.
   */
  const mountEdit = async (write) => {
    stopSpeaking();
    // A notice about kept words is read first; anything said later belongs under the Save button.
    seasideScreen(root, t(asked ? 'entry.editTitle' : 'entry.newTitle'), [...(notice ? [status] : []), story, when, land([save, another, signin]), ...(notice ? [] : [status]), ...folds, back, del], { skip: t('nav.skip') });
    root.querySelector('.seaside')?.classList.add('storypg');
    if (write) area.focus();
    await showVersions();
    await photos.refresh(onServer, onDevice());
    await helper.refresh(onServer);
  };

  /**
   * The reading screen.
   * @param {string} said  The status line.
   * @returns {HTMLElement}  The story's heading.
   */
  const mountRead = (said) => {
    stopSpeaking();
    status.textContent = said;
    const view = readView({
      id, date, text: area.value, language: storyLang, status, onServer,
      onChange: () => { notice = ''; status.textContent = ''; mountEdit(true); },
    });
    seasideScreen(root, t('entry.editTitle'), view.nodes, { skip: t('nav.skip') });
    root.querySelector('.seaside')?.classList.add('storypg');
    return view.title;
  };

  if (reads) mountRead(onServer ? '' : t('entry.savedSignedOut'));
  else await mountEdit(!asked);
}
