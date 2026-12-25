/**
 * Dictation: speech becomes text. The browser's own speech recognition does the listening; nothing is
 * recorded or sent by this code. It is tap to start and tap Done: silence never ends an answer, so when the
 * browser stops listening by itself (it does after a pause) listening starts again until the person says Done.
 * A browser with no speech recognition is reported plainly (canDictate) and the writing box keeps working.
 * An interruption (a call, another app, the lock button) never loses heard words: words still being worked out
 * are delivered as they stand, and listening starts again when the person is back.
 */

/**
 * @typedef {Object} DictationHandlers
 * @property {(text: string, info?: { interrupted: true }) => void} onFinal  Words to add to the box. `interrupted`
 *   marks words saved as they stood when listening was cut off; they are never a spoken command.
 * @property {(text: string) => void} onInterim  Words still being worked out (shown, not saved).
 * @property {(listening: boolean) => void} onState  Called when listening starts or stops.
 * @property {(kind: 'denied'|'failed') => void} onError  Called once when listening had to stop.
 */

/** Language codes whose recognition needs a region. Others pass through as they are. */
const LOCALES = { en: 'en-US', he: 'he-IL', ar: 'ar-SA', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', pt: 'pt-BR', ru: 'ru-RU', zh: 'zh-CN', ja: 'ja-JP', hi: 'hi-IN' };

/**
 * The speech language for a page language.
 * @param {string} code  Two-letter language code.
 * @returns {string}
 */
export function speechLocale(code) {
  return /** @type {Record<string, string>} */ (LOCALES)[code] || code;
}

/**
 * Add dictated words to what is already in a box, with one space between, and none at the ends.
 * @param {string} existing  The box's text.
 * @param {string} added  The new words.
 * @returns {string}
 */
export function joinSpoken(existing, added) {
  const more = added.trim();
  if (!more) return existing;
  if (!existing.trim()) return more;
  return /\s$/.test(existing) ? existing + more : `${existing} ${more}`;
}

/**
 * The browser's recognition constructor, or null when it has none.
 * @param {any} [win]
 * @returns {any}
 */
function recognitionClass(win = globalThis) {
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

/**
 * Can this browser turn speech into text?
 * @param {any} [win]
 * @returns {boolean}
 */
export function canDictate(win = globalThis) {
  return !!recognitionClass(win);
}

const TYPED_ONLY_KEY = 'be4now.typedOnly';

/**
 * Typed-only mode (B4-D5): when on, this device never starts dictation, so no voice reaches a browser speech service.
 * It is a device choice kept in storage, like the language; blocked storage means the choice lasts until the page closes.
 * @returns {boolean}
 */
export function typedOnly() {
  try { return localStorage.getItem(TYPED_ONLY_KEY) === '1'; } catch { return typedOnlyMemory; }
}

let typedOnlyMemory = false;

/**
 * @param {boolean} on  True to turn typed-only mode on.
 * @returns {void}
 */
export function setTypedOnly(on) {
  typedOnlyMemory = on;
  try { if (on) localStorage.setItem(TYPED_ONLY_KEY, '1'); else localStorage.removeItem(TYPED_ONLY_KEY); } catch { /* kept in memory */ }
}

/**
 * A dictation session for one box. Create it on the tap, call start, call stop on Done.
 * @param {string} lang  Two-letter page language.
 * @param {DictationHandlers} on
 * @param {any} [win]  The window (replaced in tests).
 * @returns {{ start: () => void, stop: () => void, active: () => boolean }}
 */
export function createDictation(lang, on, win = globalThis) {
  const Recognition = recognitionClass(win);
  let wanted = false;
  let quickEnds = 0;
  let startedAt = 0;
  /** @type {any} */
  let rec = null;
  /** Words heard but not yet sure. */
  let pending = '';
  /** True while the app is away: the next round starts on return. */
  let away = false;
  /** True once the current round's recogniser has ended. */
  let ended = true;

  const hidden = () => win.document?.visibilityState === 'hidden';
  const keepPending = () => {
    const words = pending;
    pending = '';
    if (words) on.onFinal(words, { interrupted: true });
  };

  /** Begin one listening round. @returns {boolean} false when the browser refused. */
  const round = () => {
    try {
      rec = new Recognition();
      rec.lang = speechLocale(lang);
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (/** @type {any} */ e) => {
        quickEnds = 0;
        const sure = [];
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i += 1) {
          const heard = e.results[i][0].transcript;
          if (e.results[i].isFinal) sure.push(heard); else interim += heard;
        }
        pending = wanted ? interim.trim() : '';
        for (const words of sure) on.onFinal(words);
        on.onInterim(interim.trim());
      };
      rec.onerror = (/** @type {any} */ e) => {
        // A pause with no speech and an aborted round are normal: onend starts the next round.
        if (away || e.error === 'no-speech' || e.error === 'aborted') return;
        if (wanted) keepPending();
        finish(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'denied' : 'failed');
      };
      rec.onend = () => {
        ended = true;
        on.onInterim('');
        if (!wanted) return;
        keepPending();
        if (away || hidden()) { away = true; if (!hidden()) resume(); return; }
        // A round that ends at once, again and again, means the browser will not listen: stop and say so.
        quickEnds = Date.now() - startedAt < 400 ? quickEnds + 1 : 0;
        if (quickEnds >= 5 || !round()) finish('failed');
      };
      startedAt = Date.now();
      ended = false;
      rec.start();
      return true;
    } catch {
      return false;
    }
  };

  /** The app went away: keep what was heard and end this round. */
  const pause = () => {
    if (!wanted || away) return;
    away = true;
    quickEnds = 0;
    keepPending();
    if (rec) {
      rec.onresult = null;
      try { rec.abort(); } catch { /* already ended */ }
    }
  };

  /** Back again: one new round, once the old recogniser has ended. */
  const resume = () => {
    if (!wanted || !away || hidden()) return;
    if (!ended) {
      // Some browsers never report the end of an aborted round: do not wait for it for ever.
      const old = rec;
      setTimeout(() => { if (rec === old && !ended) { old.onend = null; ended = true; resume(); } }, 1000);
      return;
    }
    away = false;
    if (!round()) finish('failed');
  };

  const onVisibility = () => { if (hidden()) pause(); else resume(); };
  /** @param {boolean} on */
  const watch = (on) => {
    const change = on ? 'addEventListener' : 'removeEventListener';
    win.document?.[change]('visibilitychange', onVisibility);
    win[change]?.('pagehide', pause);
    win[change]?.('pageshow', resume);
  };

  /** @param {'denied'|'failed'} kind */
  const finish = (kind) => {
    if (!wanted) return;
    wanted = false;
    watch(false);
    on.onState(false);
    on.onError(kind);
  };

  return {
    start() {
      if (wanted || !Recognition) return;
      wanted = true;
      quickEnds = 0;
      pending = '';
      away = hidden();
      watch(true);
      if (away || round()) on.onState(true); else finish('failed');
    },
    stop() {
      if (!wanted) return;
      wanted = false;
      pending = '';
      watch(false);
      try { rec?.stop(); } catch { /* already stopped */ }
      on.onInterim('');
      on.onState(false);
    },
    active: () => wanted,
  };
}
