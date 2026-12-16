/**
 * Listening helpers for the interview (slice 10), all on the device: a pause watcher that says when the person has
 * been quiet for a while (so the interviewer asks softly whether there is more), and a reader for the few spoken
 * commands ("that is all", "next question", "stop"). Silence alone never ends an answer: the watcher only asks;
 * moving on takes the person's word or a tap on Done. Nothing here records or sends sound.
 */

/** Waiting times offered in settings, in seconds, and the default. */
export const PAUSE_CHOICES = [4, 6, 10, 15];
export const PAUSE_DEFAULT = 6;

/**
 * @param {unknown} value  A stored or chosen number of seconds.
 * @returns {number}  The value when it is one of the choices, otherwise the default.
 */
export function cleanPause(value) {
  const n = Number(value);
  return PAUSE_CHOICES.includes(n) ? n : PAUSE_DEFAULT;
}

/**
 * A watcher that calls `onPause` once after `pauseMs` of quiet, and again only after the person has spoken again.
 * @param {{ pauseMs: number, onPause: () => void, setTimer?: (fn: () => void, ms: number) => any, clearTimer?: (id: any) => void }} options
 * @returns {{ arm: () => void, touch: () => void, disarm: () => void, setPause: (ms: number) => void, armed: () => boolean }}
 */
export function createPauseWatcher(options) {
  const setTimer = options.setTimer || ((fn, ms) => setTimeout(fn, ms));
  const clearTimer = options.clearTimer || ((id) => clearTimeout(id));
  let pauseMs = options.pauseMs;
  let armed = false;
  /** @type {any} */
  let timer = null;
  const start = () => {
    if (timer !== null) clearTimer(timer);
    timer = setTimer(() => { timer = null; if (armed) options.onPause(); }, pauseMs);
  };
  return {
    arm() { armed = true; start(); },
    touch() { if (armed) start(); },
    disarm() { armed = false; if (timer !== null) clearTimer(timer); timer = null; },
    setPause(ms) { pauseMs = ms; if (armed && timer !== null) start(); },
    armed: () => armed,
  };
}

/** @typedef {'done' | 'next' | 'more' | 'pause' | 'stop' | 'leave'} Command */

/** Whole phrases only, so a command word inside a story ("we had to stop the car") is just words. */
const PHRASES = {
  en: {
    done: ['done', 'that is all', 'thats all', 'no more', 'nothing more', 'i am done', 'im done', 'that is it', 'no that is all'],
    next: ['next', 'next question', 'move on', 'lets move on', 'skip', 'skip it'],
    more: ['ask me more', 'ask more'],
    pause: ['pause', 'wait', 'hold on', 'wait a moment'],
    stop: ['stop', 'stop the interview', 'end the interview', 'i want to stop'],
    leave: ['leave that out', 'leave it out', 'forget that', 'off the record'],
  },
  he: {
    done: ['זהו', 'זה הכל', 'זהו זה', 'סיימתי', 'אין עוד', 'לא עוד'],
    next: ['השאלה הבאה', 'הבאה', 'הלאה', 'נעבור הלאה', 'דלג'],
    more: ['תשאל אותי עוד', 'שאל עוד'],
    pause: ['הפסקה', 'רגע', 'חכה', 'חכי'],
    stop: ['עצור', 'תעצור', 'סיים את הראיון', 'די'],
    leave: ['תשאיר את זה בחוץ', 'מחק את זה', 'לא לכתוב את זה'],
  },
};

/**
 * @param {string} text  Words as spoken.
 * @returns {string}  Lower case, no punctuation, single spaces.
 */
function normalise(text) {
  return text.toLowerCase().replace(/['’`]/g, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Is this phrase, as a whole, one of the spoken commands? Checks the page language and English.
 * @param {string} text  What the person just said (a final result of the speech engine).
 * @param {string} lang  Two-letter page language.
 * @returns {Command | null}
 */
export function heardCommand(text, lang) {
  const said = normalise(text);
  if (!said || said.split(' ').length > 6) return null;
  for (const code of lang === 'en' ? ['en'] : [lang, 'en']) {
    const table = /** @type {Record<string, Record<string, string[]>>} */ (PHRASES)[code];
    if (!table) continue;
    for (const [command, phrases] of Object.entries(table)) {
      if (phrases.some((p) => normalise(p) === said)) return /** @type {Command} */ (command);
    }
  }
  return null;
}
