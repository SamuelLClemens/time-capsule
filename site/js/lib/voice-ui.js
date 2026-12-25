/**
 * The two voice controls the screens share: a microphone for a writing box (tap to start, tap Done) and a
 * speaker for any text (tap to hear it, tap again to stop). Both always carry words, never only an icon.
 * With no speech in the browser the controls still show and say so plainly when tapped.
 */
import { getLanguage, t } from './i18n.js';
import { speak, stopSpeaking, canSpeak } from './speak.js';
import { canDictate, createDictation, joinSpoken, setTypedOnly, typedOnly } from './voice.js';
import { button as plainButton, micButton, speakerButton, el } from './ui.js';
import { screenAwake } from './wake.js';

/** The reset of the read-aloud button that is playing now, so starting another one resets the first. */
let resetPlaying = () => {};

/**
 * The line that says this device may turn its screen off while it listens, and the way to hold the screen on.
 * @returns {{ line: HTMLElement, hold: () => void, release: () => void }}
 */
export function awakeNotice() {
  const who = {};
  const line = el('p', { class: 'field__hint voice__note', role: 'status' }, [t('voice.noAwake')]);
  line.hidden = true;
  return {
    line,
    hold: () => screenAwake.hold(who, (blocked) => { line.hidden = !blocked; }),
    release: () => screenAwake.release(who),
  };
}

/**
 * A microphone for a writing box. Dictated words are added at the end of the box and kept like typed ones.
 * @param {HTMLTextAreaElement | HTMLInputElement} box  The writing box.
 * @param {HTMLElement} status  The screen's status line (spoken by assistive technology).
 * @returns {HTMLElement}  The control and its privacy note, to place next to the box.
 */
export function micFor(box, status) {
  const label = () => t('voice.speak');
  const button = micButton(label());
  const note = el('p', { class: 'field__hint voice__note' }, [t('voice.privacy'), ' ', t('voice.typedOnlyWarn')]);
  const typed = plainButton(t(typedOnly() ? 'voice.typedOnlyOn' : 'voice.typedOnlyOff'));
  typed.setAttribute('aria-pressed', String(typedOnly()));
  typed.addEventListener('click', () => {
    setTypedOnly(!typedOnly());
    typed.textContent = t(typedOnly() ? 'voice.typedOnlyOn' : 'voice.typedOnlyOff');
    typed.setAttribute('aria-pressed', String(typedOnly()));
    status.textContent = t(typedOnly() ? 'voice.typedOnlyNow' : 'voice.typedOnlyEnded');
  });
  let dictation = /** @type {ReturnType<typeof createDictation> | null} */ (null);
  const awake = awakeNotice();
  const show = (/** @type {boolean} */ listening) => {
    button.replaceChildren(button.querySelector('svg') ?? '', listening ? t('voice.done') : label());
    button.setAttribute('aria-pressed', String(listening));
    button.classList.toggle('voice__btn--on', listening);
    if (listening) awake.hold(); else awake.release();
  };
  button.addEventListener('click', () => {
    if (typedOnly()) { status.textContent = t('voice.typedOnlyNow'); return; }
    if (!canDictate()) { status.textContent = t('voice.noDictation'); return; }
    if (dictation && dictation.active()) { dictation.stop(); status.textContent = t('voice.stopped'); return; }
    stopSpeaking();
    dictation = createDictation(getLanguage(), {
      onFinal: (words) => {
        box.value = joinSpoken(box.value, words);
        box.dispatchEvent(new Event('input', { bubbles: true }));
      },
      onInterim: (words) => { if (words) status.textContent = `${t('voice.hearing')} ${words}`; },
      onState: (on) => { show(on); if (on) status.textContent = t('voice.listening'); },
      onError: (kind) => { status.textContent = t(kind === 'denied' ? 'voice.denied' : 'voice.failed'); },
    });
    dictation.start();
  });
  // Leaving the screen ends listening.
  window.addEventListener('hashchange', () => dictation?.stop(), { once: true });
  return el('div', { class: 'voice' }, [button, typed, note, awake.line]);
}

/**
 * A speaker for a text. The text is read when tapped, so a story edited since is read as it now stands.
 * @param {() => string} getText  Gives the text to read.
 * @param {HTMLElement} status  The screen's status line.
 * @param {string} [lang]  The text's language; the page language when left out.
 * @returns {HTMLButtonElement}
 */
export function speakerFor(getText, status, lang = getLanguage()) {
  const button = speakerButton(t('voice.read'));
  button.classList.add('voice__read');
  const rest = () => {
    button.replaceChildren(button.querySelector('svg') ?? '', t('voice.read'));
    button.setAttribute('aria-pressed', 'false');
  };
  button.addEventListener('click', () => {
    if (button.getAttribute('aria-pressed') === 'true') { stopSpeaking(); rest(); return; }
    if (!canSpeak()) { status.textContent = t('voice.noSpeech'); return; }
    const text = getText();
    if (!text.trim()) { status.textContent = t('voice.nothing'); return; }
    resetPlaying();
    resetPlaying = rest;
    button.replaceChildren(button.querySelector('svg') ?? '', t('voice.stop'));
    button.setAttribute('aria-pressed', 'true');
    if (!speak(text, lang, rest)) rest();
  });
  button.setAttribute('aria-pressed', 'false');
  return button;
}
