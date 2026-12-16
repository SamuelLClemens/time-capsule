/**
 * Read aloud: any text is spoken by the voice the device already has (on-device first: it works offline and
 * costs nothing). Long text is spoken in sentence-sized pieces, because some browsers cut off one long
 * utterance. A device with no speech is reported plainly (canSpeak).
 */

/** The longest piece handed to the voice at once, in characters. */
const PIECE = 200;

/**
 * Split text into pieces of whole sentences, none longer than PIECE unless one sentence is.
 * @param {string} text
 * @returns {string[]}
 */
export function pieces(text) {
  const sentences = text.replace(/\s+/g, ' ').trim().match(/[^.!?…؟。]+[.!?…؟。]*\s*/g) || [];
  /** @type {string[]} */
  const out = [];
  let run = '';
  for (const s of sentences) {
    if (run && run.length + s.length > PIECE) { out.push(run.trim()); run = ''; }
    run += s;
  }
  if (run.trim()) out.push(run.trim());
  return out;
}

/**
 * Choose the voice for a language: an exact language match, preferring one that runs on the device.
 * @param {{ lang: string, localService: boolean }[]} voices
 * @param {string} lang  Two-letter language code.
 * @returns {any}  The voice, or null when the device has none for this language (the default voice then speaks).
 */
export function pickVoice(voices, lang) {
  const mine = voices.filter((v) => v.lang.toLowerCase().replace('_', '-').split('-')[0] === lang);
  return mine.find((v) => v.localService) || mine[0] || null;
}

/**
 * Can this device read text aloud?
 * @param {any} [win]
 * @returns {boolean}
 */
export function canSpeak(win = globalThis) {
  return !!(win.speechSynthesis && win.SpeechSynthesisUtterance);
}

/** True while something is being read. */
let reading = false;
/** Counts reads so a stopped read cannot start its next piece. */
let turn = 0;

/**
 * Stop any reading now.
 * @param {any} [win]
 */
export function stopSpeaking(win = globalThis) {
  turn += 1;
  reading = false;
  if (canSpeak(win)) win.speechSynthesis.cancel();
}

/**
 * Read a text aloud, replacing anything already being read.
 * @param {string} text
 * @param {string} lang  Two-letter language code of the text.
 * @param {() => void} onEnd  Called when reading finishes or is stopped.
 * @param {any} [win]
 * @returns {boolean}  false when there is nothing to read or the device cannot.
 */
export function speak(text, lang, onEnd, win = globalThis) {
  const list = pieces(text);
  if (!canSpeak(win) || !list.length) return false;
  stopSpeaking(win);
  const mine = turn;
  reading = true;
  const voice = pickVoice(win.speechSynthesis.getVoices(), lang);
  /** @param {number} i */
  const next = (i) => {
    if (mine !== turn) return;
    if (i >= list.length) { reading = false; onEnd(); return; }
    const u = new win.SpeechSynthesisUtterance(list[i]);
    u.lang = voice ? voice.lang : lang;
    if (voice) u.voice = voice;
    u.onend = () => next(i + 1);
    u.onerror = () => { if (mine === turn) { reading = false; onEnd(); } };
    win.speechSynthesis.speak(u);
  };
  next(0);
  return true;
}

/** @returns {boolean} True while a text is being read. */
export function isReading() {
  return reading;
}
