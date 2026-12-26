/**
 * The interview's panels (slice 10): the start panel with the consent, the pause offer, the help panel, the plain
 * messages and the ending. Each returns elements; interview.js decides when to show them. Every word comes from the
 * language files, and every button carries words.
 */
import { slotKey } from '../lib/account.js';
import { t } from '../lib/i18n.js';
import { PAUSE_CHOICES, cleanPause } from '../lib/listen.js';
import { land } from '../lib/seaside.js';
import { button, el } from '../lib/ui.js';

const PREFS = 'tc.interviewPrefs';
const ACTIVE = 'tc.interview';
const DRAFT = 'tc.interviewDraft';

/** @typedef {{ level: string, pause: number, talk: boolean | null }} Prefs */

/**
 * Device preferences for the interview (how far to follow up, how long to wait, talking or typing). These are about
 * the device, not the person, so they stay after sign-out like the language.
 * @returns {Prefs}
 */
export function readPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(PREFS) || '{}');
    return { level: ['gentle', 'lead', 'deep'].includes(raw.level) ? raw.level : 'lead', pause: cleanPause(raw.pause), talk: typeof raw.talk === 'boolean' ? raw.talk : null };
  } catch {
    return { level: 'lead', pause: cleanPause(null), talk: null };
  }
}

/** @param {Partial<Prefs>} change  What to change. */
export function writePrefs(change) {
  try { localStorage.setItem(PREFS, JSON.stringify({ ...readPrefs(), ...change })); } catch { /* storage blocked: the choice lasts until the page closes */ }
}

/** @returns {string | null}  The id of the interview in progress on this device (so a reload resumes it). */
export function activeId() {
  try { return localStorage.getItem(slotKey(ACTIVE)); } catch { return null; }
}

/** @param {string | null} id  The interview in progress, or null when it ended. */
export function setActiveId(id) {
  try { if (id) localStorage.setItem(slotKey(ACTIVE), id); else localStorage.removeItem(slotKey(ACTIVE)); } catch { /* storage blocked */ }
}

/**
 * The words of an answer not yet sent, kept on this device on every change so a reload, an update or a dropped
 * connection loses nothing. It belongs to one interview and goes at sign-out (lib/store.js).
 * @param {string} id  The interview.
 * @returns {string}  The kept words, or an empty string.
 */
export function readDraft(id) {
  try {
    const raw = JSON.parse(localStorage.getItem(slotKey(DRAFT)) || 'null');
    return raw && raw.id === id && typeof raw.text === 'string' ? raw.text : '';
  } catch {
    return '';
  }
}

/**
 * @param {string} id  The interview.
 * @param {string} text  The words so far; an empty text removes the kept draft.
 */
export function writeDraft(id, text) {
  try {
    if (text) localStorage.setItem(slotKey(DRAFT), JSON.stringify({ id, text })); else localStorage.removeItem(slotKey(DRAFT));
  } catch { /* storage blocked: the words are still in the box */ }
}

/**
 * A labelled select.
 * @param {string} id
 * @param {string} label
 * @param {[string, string][]} options  [value, text] pairs.
 * @param {string} value  The chosen value.
 * @returns {{ box: HTMLElement, select: HTMLSelectElement }}
 */
export function choice(id, label, options, value) {
  const select = /** @type {HTMLSelectElement} */ (el('select', { class: 'field__input', id }));
  for (const [v, text] of options) {
    const option = /** @type {HTMLOptionElement} */ (el('option', { value: v }, [text]));
    option.selected = v === value;
    select.append(option);
  }
  return { box: el('div', { class: 'field' }, [el('label', { class: 'field__label', for: id }, [label]), select]), select };
}

/** @returns {[string, string][]}  The waiting-time choices. */
export function pauseOptions() {
  return PAUSE_CHOICES.map((s) => [String(s), `${s} ${t('interview.seconds')}`]);
}

/**
 * The start panel: the consent (a yes before anything is sent), the starting point, the level and the waiting time.
 * @param {{ onBegin: (choices: { level: string, trigger: { kind: string, text: string } }) => void, onCancel: () => void }} handlers
 * @returns {HTMLElement[]}
 */
export function startPanel(handlers) {
  const prefs = readPrefs();
  const kinds = /** @type {[string, string][]} */ ([['none', t('interview.startNone')], ['photo', t('interview.startPhoto')], ['year', t('interview.startYear')], ['place', t('interview.startPlace')], ['object', t('interview.startObject')], ['song', t('interview.startSong')]]);
  const from = choice('itv-from', t('interview.startFrom'), kinds, 'none');
  const text = /** @type {HTMLInputElement} */ (el('input', { class: 'field__input', id: 'itv-text', type: 'text', maxlength: '200' }));
  const textBox = el('div', { class: 'field' }, [el('label', { class: 'field__label', for: 'itv-text' }, [t('interview.startText')]), text]);
  textBox.hidden = true;
  from.select.addEventListener('change', () => { textBox.hidden = from.select.value === 'none'; });
  const level = choice('itv-level', t('interview.level'), [['gentle', t('interview.levelGentle')], ['lead', t('interview.levelLead')], ['deep', t('interview.levelDeep')]], prefs.level);
  const wait = choice('itv-wait', t('interview.wait'), pauseOptions(), String(prefs.pause));
  const status = el('p', { class: 'status', role: 'status' });
  const begin = button(t('interview.consentYes'), { tone: 'primary' });
  begin.addEventListener('click', () => {
    const kind = from.select.value;
    if (kind !== 'none' && !text.value.trim()) { status.textContent = t('interview.startText'); text.focus(); return; }
    writePrefs({ level: level.select.value, pause: cleanPause(wait.select.value) });
    handlers.onBegin({ level: level.select.value, trigger: { kind, text: kind === 'none' ? '' : text.value.trim() } });
  });
  const no = el('a', { class: 'btn', href: '#home' }, [t('interview.consentNo')]);
  return [
    el('p', { class: 'itv__intro' }, [t('interview.intro')]),
    from.box, textBox, level.box, wait.box,
    el('section', { class: 'itv__panel', 'aria-labelledby': 'itv-consent' }, [
      el('h2', { class: 'section-title', id: 'itv-consent' }, [t('interview.consentTitle')]),
      el('p', {}, [t('interview.consentBody')]),
      el('div', { class: 'itv__row' }, [begin, no]),
    ]),
    status,
  ];
}

/**
 * The pause offer after a painful topic: no probing, a real choice.
 * @param {{ onPause: () => void, onLighter: () => void }} handlers
 * @returns {HTMLElement}
 */
export function pausePanel(handlers) {
  const heading = el('h2', { class: 'section-title', id: 'itv-pause', tabindex: '-1' }, [t('interview.pauseTitle')]);
  const pause = button(t('interview.pauseBtn'));
  // Neither choice is the loud one: after a painful answer nothing presses the person to go on.
  const lighter = button(t('interview.lighter'));
  pause.addEventListener('click', handlers.onPause);
  lighter.addEventListener('click', handlers.onLighter);
  return el('section', { class: 'itv__panel', id: 'itv-pause-panel', 'aria-labelledby': 'itv-pause' }, [heading, el('p', {}, [t('interview.pauseBody')]), el('div', { class: 'itv__row' }, [pause, lighter])]);
}

/**
 * The help panel when someone may harm themselves. It holds a generic line only; the list of help lines for the
 * person's country waits for decision 9 (docs/plan/decisions.md), so no number is written here.
 * @returns {HTMLElement}
 */
export function helpPanel() {
  const heading = el('h2', { class: 'section-title', id: 'itv-help', tabindex: '-1' }, [t('interview.helpTitle')]);
  return el('section', { class: 'itv__panel itv__panel--help', role: 'alert', 'aria-labelledby': 'itv-help' }, [
    heading, el('p', {}, [t('interview.helpBody')]), el('p', {}, [t('interview.helpMore')]), el('a', { class: 'btn btn--primary', href: '#home' }, [t('interview.helpHome')]),
  ]);
}

/**
 * A plain message with a way home.
 * @param {string} key  The language key under "interview".
 * @param {HTMLElement[]} [extra]  More buttons before the Home link.
 * @returns {HTMLElement[]}
 */
export function messagePanel(key, extra = []) {
  return [el('p', { class: 'status', role: 'status' }, [t(`interview.${key}`)]), ...extra, el('a', { class: 'btn', href: '#home' }, [t('interview.home')])];
}

/**
 * The ending: the person's own answers, and the choice to save them as a story.
 * @param {string} answers  Their answers, joined, exactly as given.
 * @param {() => void} onSave  Called when they choose to save.
 * @returns {HTMLElement[]}
 */
export function endPanel(answers, onSave) {
  const save = button(t('interview.saveStory'), { tone: 'primary' });
  save.addEventListener('click', onSave);
  return [
    el('h2', { class: 'section-title' }, [t('interview.endTitle')]),
    el('p', {}, [t('interview.endBody')]),
    ...(answers ? [el('p', { class: 'itv__text' }, [answers]), land([save])] : []),
    el('div', { id: 'itv-note', 'aria-live': 'polite' }),
    el('p', { class: 'status', role: 'status', id: 'itv-end-status' }),
    el('a', { class: 'btn', href: '#home' }, [t('interview.home')]),
  ];
}
