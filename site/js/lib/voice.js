/**
 * Dictation: speech becomes text. The browser's own speech recognition does the listening; nothing is
 * recorded or sent by this code. It is tap to start and tap Done: silence never ends an answer, so when the
 * browser stops listening by itself (it does after a pause) listening starts again until the person says Done.
 * A browser with no speech recognition is reported plainly (canDictate) and the writing box keeps working.
 */

/**
 * @typedef {Object} DictationHandlers
 * @property {(text: string) => void} onFinal  Words the browser is sure of, to add to the box.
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

  /** Begin one listening round. @returns {boolean} false when the browser refused. */
  const round = () => {
    try {
      rec = new Recognition();
      rec.lang = speechLocale(lang);
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (/** @type {any} */ e) => {
        quickEnds = 0;
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i += 1) {
          const heard = e.results[i][0].transcript;
          if (e.results[i].isFinal) on.onFinal(heard); else interim += heard;
        }
        on.onInterim(interim.trim());
      };
      rec.onerror = (/** @type {any} */ e) => {
        // A pause with no speech and an aborted round are normal: onend starts the next round.
        if (e.error === 'no-speech' || e.error === 'aborted') return;
        finish(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'denied' : 'failed');
      };
      rec.onend = () => {
        on.onInterim('');
        if (!wanted) return;
        // A round that ends at once, again and again, means the browser will not listen: stop and say so.
        quickEnds = Date.now() - startedAt < 400 ? quickEnds + 1 : 0;
        if (quickEnds >= 5 || !round()) finish('failed');
      };
      startedAt = Date.now();
      rec.start();
      return true;
    } catch {
      return false;
    }
  };

  /** @param {'denied'|'failed'} kind */
  const finish = (kind) => {
    if (!wanted) return;
    wanted = false;
    on.onState(false);
    on.onError(kind);
  };

  return {
    start() {
      if (wanted || !Recognition) return;
      wanted = true;
      quickEnds = 0;
      if (round()) on.onState(true); else finish('failed');
    },
    stop() {
      if (!wanted) return;
      wanted = false;
      try { rec.stop(); } catch { /* already stopped */ }
      on.onInterim('');
      on.onState(false);
    },
    active: () => wanted,
  };
}
