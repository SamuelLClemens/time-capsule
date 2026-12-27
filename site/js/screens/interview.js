/**
 * Interview ("Talk with me", slice 10): a warm AI interview, one question at a time, by voice or by typing.
 * Rules of the screen (docs/plan/interviewing.md): the question is always shown in words as well as spoken; the
 * microphone is off while a question is read, so the AI's own voice never lands in the answer; silence never ends an
 * answer (after a pause the interviewer asks softly whether there is more, and moves on only on the person's word
 * or a tap on Done); typing and talking mix freely; Pause, Stop, Ask me more and Next question are always on screen.
 * Nothing is sent to the AI before the person says yes on the start panel. The safety and the model sit on the
 * server (functions/_lib/interview.js); this file only shows what the server decides.
 */
import { createEntry, endInterview, getInterview, interviewStatus, leaveOutTurn, listNotes, makeNote, sendTurn, startInterview, writeStory } from '../lib/api.js';
import { today } from '../lib/dates.js';
import { accountId } from '../lib/account.js';
import { getLanguage, t } from '../lib/i18n.js';
import { createPauseWatcher, heardCommand } from '../lib/listen.js';
import { speak, stopSpeaking, canSpeak } from '../lib/speak.js';
import { seasideIcon } from '../lib/scenery.js';
import { land, seasideScreen } from '../lib/seaside.js';
import { newEntryId } from '../lib/store.js';
import { button, el, statusLine } from '../lib/ui.js';
import { canDictate, createDictation, joinSpoken, typedOnly } from '../lib/voice.js';
import { awakeNotice, speakerFor } from '../lib/voice-ui.js';
import { activeId, choice, endPanel, helpPanel, messagePanel, pauseOptions, pausePanel, readDraft, readPrefs, setActiveId, startPanel, writeDraft, writePrefs } from './interview-panels.js';
import { cleanPause } from '../lib/listen.js';
import { notesSection } from './interview-notes.js';

const FALLBACKS = 10;
/** Answers before "Show a draft so far" appears (the server needs the same number, MIN_DRAFT_ANSWERS). */
const DRAFT_AFTER = 3;

/**
 * Draw the interview screen: the start panel, or the interview in progress after a reload.
 * @param {HTMLElement} root  The element that holds the screen.
 * @returns {Promise<void>}
 */
export async function render(root) {
  const show = (/** @type {HTMLElement[]} */ parts) => seasideScreen(root, t('interview.title'), parts, { skip: t('nav.skip') });
  const available = await interviewStatus();
  if (!available.ok && available.status === 401) { show([el('p', { class: 'status' }, [t('interview.signedOut')]), el('a', { class: 'btn btn--primary', href: '#signin' }, [t('home.signin')])]); return; }
  if (available.ok && !available.data.available) { show(messagePanel('off')); return; }
  if (!available.ok) { show(messagePanel('offline')); return; }
  const saved = activeId();
  if (saved) {
    const found = await getInterview(saved);
    if (found.ok && found.data.interview.status === 'open') { session(root, found.data.interview.id, found.data.turns, true); return; }
    setActiveId(null);
  }
  const earlier = await listNotes();
  const status = statusLine();
  show([...startPanel({
    onCancel: () => { location.hash = '#home'; },
    onBegin: async ({ level, trigger }) => {
      const id = newEntryId();
      const made = await startInterview({ id, level, language: getLanguage(), trigger });
      if (!made.ok) { show(messagePanel(made.status === 0 ? 'offline' : 'unavailable')); return; }
      setActiveId(id);
      session(root, id, [], false);
    },
  }), ...(earlier.ok && earlier.data.summaries.length ? [notesSection(earlier.data.summaries, status, { id: 'itv-notes', title: t('notes.title'), hint: t('notes.hint') })] : []), status]);
}

/**
 * The fixed question for a fallback turn: the screen's own words, in the page language.
 * @param {number} index  How many questions came before it.
 * @returns {string}
 */
function fixedQuestion(index) {
  return t(`ask.q${(index % FALLBACKS) + 1}`);
}

/**
 * Run an interview on screen.
 * @param {HTMLElement} root  The element that holds the screen.
 * @param {string} id  The interview.
 * @param {import('../lib/api.js').Turn[]} turns  The turns already stored (a reload), oldest first.
 * @param {boolean} resumed  True after a reload.
 * @returns {void}
 */
function session(root, id, turns, resumed) {
  const owner = accountId(); // the story is saved only to the account that was interviewed
  const lang = getLanguage();
  const prefs = readPrefs();
  let talking = !typedOnly() && (prefs.talk === null ? canDictate() : prefs.talk && canDictate());
  let busy = false;
  let paused = false;
  let asked = 0;
  /** @type {{ id: string, text: string } | null} */
  let retry = null;
  /** @type {{ id: string, text: string }[]} */
  const answers = [];
  /** @type {ReturnType<typeof createDictation> | null} */
  let dictation = null;

  const status = statusLine();
  const caption = el('p', { class: 'itv__q', id: 'itv-q', 'aria-live': 'polite', dir: 'auto' });
  const box = /** @type {HTMLTextAreaElement} */ (el('textarea', { class: 'field__input itv__box', id: 'itv-answer' }));
  const list = el('ol', { class: 'itv__answers' });
  const area = el('div', { class: 'itv__area' });
  const listHeading = el('h2', { class: 'section-title' }, [t('interview.mine')]);
  listHeading.hidden = true;

  const awake = awakeNotice();
  // The listening state: the sun on the sea over a sheet, with the words being heard just above the answer box.
  const live = el('p', { class: 'itv__live', dir: 'auto' });
  const hear = el('div', { class: 'itv__hear', hidden: '' }, [
    el('div', { class: 'itv__sun', 'aria-hidden': 'true' }),
    el('p', { class: 'itv__on', 'aria-hidden': 'true' }, [t('interview.listeningWord')]),
  ]);
  /** Shown only while the microphone is on; the status line says the same to assistive technology. */
  const setListening = (/** @type {boolean} */ on) => { hear.hidden = !on; live.textContent = ''; };
  const stopListening = () => { watcher.disarm(); dictation?.stop(); dictation = null; setListening(false); };
  /** Words from the microphone: a command, or more of the answer. */
  const heard = (/** @type {string} */ words, /** @type {{ interrupted: true } | undefined} */ info) => {
    watcher.touch();
    const command = info?.interrupted ? null : heardCommand(words, lang);
    if (command) { act(command); return; }
    box.value = joinSpoken(box.value, words);
    writeDraft(id, box.value);
  };
  const startListening = () => {
    if (!talking || paused || busy || dictation) return;
    dictation = createDictation(lang, {
      onFinal: (words, info) => { live.textContent = ''; heard(words, info); },
      onInterim: (words) => { live.textContent = words; if (words) watcher.touch(); },
      onState: (on) => { if (on) status.textContent = t('interview.listening'); },
      onError: (kind) => { dictation = null; talking = false; awake.release(); setListening(false); showMode(); status.textContent = t(kind === 'denied' ? 'voice.denied' : 'voice.failed'); },
    });
    awake.hold();
    setListening(true);
    dictation.start();
    watcher.arm();
  };

  /** After a pause the interviewer asks softly, without the microphone hearing it, and listens again. */
  const watcher = createPauseWatcher({ pauseMs: prefs.pause * 1000, onPause: () => {
    if (busy || paused || document.visibilityState === 'hidden') return;
    status.textContent = t('interview.nudge');
    dictation?.stop(); dictation = null;
    setListening(false);
    if (!canSpeak() || !speak(t('interview.nudge'), lang, () => startListeningAfterNudge())) startListeningAfterNudge();
  } });
  const startListeningAfterNudge = () => {
    if (!talking || paused || busy || dictation) return;
    dictation = createDictation(lang, { onFinal: (w, info) => { live.textContent = ''; heard(w, info); }, onInterim: (w) => { live.textContent = w; if (w) watcher.touch(); }, onState: () => {}, onError: () => { dictation = null; awake.release(); setListening(false); } });
    setListening(true);
    dictation.start();
  };
  /** Back from another app: the quiet time starts again from now. */
  const onReturn = () => { if (document.visibilityState !== 'hidden' && dictation?.active()) watcher.arm(); };
  document.addEventListener('visibilitychange', onReturn);

  /** Show a question in words, then read it aloud with the microphone off, then listen. */
  const showQuestion = (/** @type {string} */ text) => {
    caption.textContent = text;
    box.value = '';
    writeDraft(id, '');
    status.textContent = '';
    stopListening();
    // Held from the question on, so the screen does not sleep while a long question is read aloud.
    if (talking && !paused) awake.hold();
    if (talking && canSpeak()) {
      status.textContent = t('interview.asking');
      if (!speak(text, lang, () => startListening())) startListening();
    } else startListening();
  };

  const addAnswer = (/** @type {string | null} */ answerId, /** @type {string} */ text) => {
    if (!answerId) return;
    answers.push({ id: answerId, text });
    listHeading.hidden = false;
    draftBtn.hidden = answers.length < DRAFT_AFTER;
    const leave = button(t('interview.leave'));
    const row = el('li', { class: 'itv__answer' }, [el('p', { class: 'itv__text' }, [text]), leave]);
    leave.addEventListener('click', () => leaveOut(answerId, row));
    list.append(row);
  };

  const leaveOut = async (/** @type {string} */ answerId, /** @type {HTMLElement} */ row) => {
    const res = await leaveOutTurn(id, answerId);
    if (!res.ok) { status.textContent = t('interview.leaveFailed'); return; }
    row.remove();
    const at = answers.findIndex((a) => a.id === answerId);
    const gone = at >= 0 ? answers.splice(at, 1)[0].text : '';
    listHeading.hidden = answers.length === 0;
    draftBtn.hidden = answers.length < DRAFT_AFTER;
    if (draftBtn.hidden) draftHost.replaceChildren();
    status.textContent = `${t('interview.left')} "${gone.length > 40 ? `${gone.slice(0, 40)}...` : gone}"`;
  };

  /** Send an answer (or just the request for a question) and show what the server decides. */
  const ask = async (/** @type {{ answer?: string, action?: 'answer' | 'more' | 'next' }} */ turn) => {
    if (busy) return;
    busy = true;
    stopListening();
    stopSpeaking();
    controls(true);
    status.textContent = t('interview.thinking');
    const sent = turn.answer ?? '';
    // The same words go with the same id again after a failure, so a retry never stores an answer twice.
    const answerId = sent ? (retry && retry.text === sent ? retry.id : newEntryId()) : undefined;
    const res = await sendTurn(id, answerId ? { ...turn, answer_id: answerId } : turn);
    busy = false;
    controls(false);
    if (!res.ok) {
      awake.release();
      const key = res.status === 0 ? 'offline' : res.error === 'allowance' ? 'allowance' : res.error === 'budget' ? 'budget' : res.error === 'ai_off' ? 'off' : res.error === 'stopped' ? 'helpHome' : 'unavailable';
      if (res.status === 0 || res.error === 'unavailable' || !res.error) { status.textContent = t(`interview.${key}`); if (sent) { box.value = sent; retry = { id: /** @type {string} */ (answerId), text: sent }; } return; }
      stopListening();
      area.replaceChildren(...messagePanel(key, answers.length ? [finishButton()] : []));
      return;
    }
    const data = res.data;
    retry = null;
    writeDraft(id, '');
    addAnswer(data.answerId, sent);
    if (data.kind === 'help') {
      awake.release();
      setActiveId(null);
      const panel = helpPanel();
      area.replaceChildren(panel);
      /** @type {HTMLElement} */ (panel.querySelector('h2')).focus();
      return;
    }
    if (data.kind === 'pause') {
      awake.release();
      box.value = '';
      status.textContent = '';
      const panel = pausePanel({
        onPause: () => { panel.remove(); setPaused(true); },
        onLighter: () => { panel.remove(); ask({ action: 'next' }); },
      });
      panelHost.replaceChildren(panel);
      /** @type {HTMLElement} */ (panel.querySelector('h2')).focus();
      return;
    }
    if (data.kind === 'saved') return; // only Stop asks for a save, and it never reaches here
    panelHost.replaceChildren();
    const index = asked;
    asked += 1;
    showQuestion(data.text ?? fixedQuestion(data.fallback ? data.fallback - 1 : index));
  };

  /** Finish: show the person's own answers and offer to save them as a story. */
  const finish = async () => {
    awake.release();
    stopListening();
    stopSpeaking();
    const left = box.value.trim();
    if (left) {
      // Words not yet sent are stored first (no question is asked). If that fails they stay in the box, and Stop can be pressed again.
      const aid = retry && retry.text === left ? retry.id : newEntryId();
      const saved = await sendTurn(id, { answer: left, answer_id: aid, action: 'save' });
      if (!saved.ok) { retry = { id: aid, text: left }; status.textContent = t('interview.offline'); return; }
      retry = null;
      writeDraft(id, '');
      addAnswer(saved.data.answerId, left);
      box.value = '';
      if (saved.data.kind === 'help') {
        setActiveId(null);
        const panel = helpPanel();
        area.replaceChildren(panel);
        /** @type {HTMLElement} */ (panel.querySelector('h2')).focus();
        return;
      }
    }
    const res = await endInterview(id);
    setActiveId(null);
    const text = res.ok ? res.data.text : answers.map((a) => a.text).join('\n\n');
    // The short note for next time is made now, after the end, and never holds up saving the story.
    const afterEnd = async () => {
      const host = document.getElementById('itv-note');
      const line = document.getElementById('itv-end-status');
      if (!host || !line || !res.ok || !answers.length) return;
      const note = await makeNote(id);
      if (!note.ok || !note.data.summary || (note.data.kind !== 'saved' && note.data.kind !== 'exists')) return;
      host.replaceChildren(notesSection([{ id, created_at: Math.floor(Date.now() / 1000), summary: note.data.summary }], line, { id: 'itv-note-title', title: t('notes.endTitle'), hint: t('notes.endHint') }));
    };
    area.replaceChildren(...endPanel(text, async () => {
      const made = await createEntry({ id: newEntryId(), occurred_at: today(), text, language: lang }, owner);
      if (made.ok) location.hash = `#entry?id=${encodeURIComponent(made.data.id)}`;
      else /** @type {HTMLElement} */ (document.getElementById('itv-end-status')).textContent = t('interview.saveFailed');
    }));
    afterEnd();
  };
  const finishButton = () => { const b = button(t('interview.stop')); b.addEventListener('click', finish); return b; };

  const setPaused = (/** @type {boolean} */ on) => {
    paused = on;
    pauseBtn.textContent = t(on ? 'interview.resume' : 'interview.pause');
    pauseBtn.setAttribute('aria-pressed', String(on));
    if (on) { awake.release(); stopListening(); stopSpeaking(); status.textContent = t('interview.paused'); } else { status.textContent = ''; startListening(); }
  };

  /** One place for every command, tapped or spoken. */
  const act = (/** @type {import('../lib/listen.js').Command} */ command) => {
    if (command === 'pause') { setPaused(!paused); return; }
    if (command === 'stop') { finish(); return; }
    if (command === 'leave') {
      // Words being spoken right now are what the person means; only with an empty box does it mean the answer before.
      if (box.value.trim()) { box.value = ''; writeDraft(id, ''); status.textContent = t('interview.cleared'); return; }
      const last = answers[answers.length - 1];
      if (last) leaveOut(last.id, /** @type {HTMLElement} */ (list.lastElementChild));
      return;
    }
    const text = box.value.trim();
    if (command === 'done') {
      if (!text) { status.textContent = t('interview.empty'); box.focus(); return; }
      ask({ answer: text, action: 'answer' });
    } else ask({ ...(text ? { answer: text } : {}), action: command });
  };

  const doneBtn = button(t('interview.done'), { tone: 'primary' });
  const moreBtn = button(t('interview.more'));
  const nextBtn = button(t('interview.next'));
  const pauseBtn = button(t('interview.pause'));
  const stopBtn = button(t('interview.stop'));
  doneBtn.addEventListener('click', () => act('done'));
  moreBtn.addEventListener('click', () => act('more'));
  nextBtn.addEventListener('click', () => act('next'));
  pauseBtn.addEventListener('click', () => act('pause'));
  stopBtn.addEventListener('click', () => act('stop'));
  const controls = (/** @type {boolean} */ off) => { for (const b of [doneBtn, moreBtn, nextBtn]) b.disabled = off; };

  const modeButton = button('');
  const showMode = () => modeButton.replaceChildren(seasideIcon(talking ? 'pencil' : 'mic'), t(talking ? 'interview.typeInstead' : 'interview.handsFree'));
  showMode();
  modeButton.addEventListener('click', () => {
    if (!talking && typedOnly()) { status.textContent = t('voice.typedOnlyNow'); return; }
    talking = !talking && canDictate();
    writePrefs({ talk: talking });
    showMode();
    status.textContent = t(talking ? 'interview.modeTalking' : 'interview.modeTyping');
    if (talking) startListening(); else { awake.release(); stopListening(); }
  });
  // Typing counts as speaking up: the pause watcher waits for the person.
  box.addEventListener('input', () => { watcher.touch(); writeDraft(id, box.value); });

  const wait = choice('itv-wait-live', t('interview.wait'), pauseOptions(), String(prefs.pause));
  wait.select.addEventListener('change', () => { const s = cleanPause(wait.select.value); writePrefs({ pause: s }); watcher.setPause(s * 1000); });
  // The fold's title is the setting's name: a second copy of the same words above the select is dropped.
  wait.box.querySelector('label')?.remove();
  wait.select.setAttribute('aria-labelledby', 'itv-wait-title');
  const settings = el('details', { class: 'itv__settings' }, [el('summary', { id: 'itv-wait-title' }, [t('interview.wait')]), wait.box]);
  const panelHost = el('div', {});
  // A short draft of the answers so far. It only shows text: nothing is saved, and the answers stay as they were said.
  const draftBtn = button(t('storyai.draftButton'));
  draftBtn.hidden = true;
  const draftHost = el('div', { class: 'itv__panel', 'aria-live': 'polite' });
  draftHost.hidden = true;
  draftBtn.addEventListener('click', async () => {
    // Reading it aloud must not reach the microphone, so the interview is paused first.
    if (!paused) setPaused(true);
    draftBtn.disabled = true;
    status.textContent = t('storyai.working');
    const res = await writeStory({ interview_id: id });
    draftBtn.disabled = false;
    if (!res.ok) { status.textContent = t(`storyai.${res.status === 0 ? 'offline' : ({ ai_off: 'off', allowance: 'allowance', budget: 'budget', too_short: 'tooShort' }[/** @type {string} */ (res.error)] ?? 'unavailable')}`); return; }
    status.textContent = '';
    if (res.data.kind !== 'proposal') { status.textContent = t(res.data.kind === 'help' ? 'interview.helpBody' : 'storyai.declined'); return; }
    const text = res.data.text;
    const close = button(t('storyai.draftClose'));
    const heading = el('h3', { class: 'section-title', tabindex: '-1' }, [t('storyai.draftTitle')]);
    close.addEventListener('click', () => { draftHost.replaceChildren(); draftHost.hidden = true; draftBtn.focus(); });
    draftHost.replaceChildren(heading, el('p', { class: 'field__hint' }, [t('storyai.draftHint')]), el('p', { class: 'itv__text' }, [text]), speakerFor(() => text, status), close);
    draftHost.hidden = false;
    heading.focus();
  });

  // Two columns on a wide window: what is asked, and the answer. The band of land stays outside them.
  area.append(
    el('div', { class: 'itv__grid' }, [
      el('div', { class: 'itv__col' }, [
        el('h2', { class: 'itv__word' }, [t('interview.question')]), caption,
        el('div', { class: 'boxes itv__say' }, [speakerFor(() => caption.textContent || '', status), modeButton]),
        panelHost,
      ]),
      el('div', { class: 'itv__col' }, [
        hear, live, status,
        el('div', { class: 'field' }, [el('label', { class: 'field__label', for: 'itv-answer' }, [t('interview.answerLabel')]), box]),
        awake.line,
      ]),
    ]),
    land([doneBtn, el('div', { class: 'boxes' }, [moreBtn, nextBtn, pauseBtn, stopBtn])]),
    draftBtn, draftHost,
    settings, listHeading, list,
  );
  seasideScreen(root, t('interview.title'), [area], { skip: t('nav.skip') });
  root.querySelector('.seaside')?.classList.add('itvpg');
  window.addEventListener('hashchange', () => {
    document.removeEventListener('visibilitychange', onReturn);
    awake.release();
    stopListening();
    stopSpeaking();
  }, { once: true });

  // Resume: show what is stored, then continue from where the interview stands.
  let lastAi = null;
  for (const turn of turns) {
    if (turn.role === 'ai') { lastAi = turn.kind === 'fallback' ? fixedQuestion(asked) : turn.text; asked += 1; } else if (turn.kind !== 'painful') addAnswer(turn.id, turn.text);
  }
  const lastTurn = turns[turns.length - 1];
  const kept = resumed ? readDraft(id) : '';
  if (lastTurn && lastTurn.role === 'ai' && lastAi) showQuestion(lastAi);
  else ask(turns.length ? { action: 'answer' } : {});
  if (kept) { box.value = kept; writeDraft(id, kept); }
  if (resumed) status.textContent = t('interview.resumed');
}
