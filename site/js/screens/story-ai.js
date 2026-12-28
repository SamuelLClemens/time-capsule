/**
 * The writing helper on the story screen (slice 11): "Write it as a story" and "Tell me what to change". The AI only
 * PROPOSES: the proposal is shown with its changes highlighted (underline and bold for added words, a line through
 * removed ones, so colour is never the only signal), and nothing is saved until the person taps Keep. Undo leaves the
 * story as it was. A kept proposal is a new version; the earlier ones stay in the version list. Every text has a
 * speaker, and the request box has a microphone.
 */
import { editStory, interviewStatus, keepChange, writeStory } from '../lib/api.js';
import { t } from '../lib/i18n.js';
import { button, el } from '../lib/ui.js';
import { micFor, speakerFor } from '../lib/voice-ui.js';
import { helpPanel } from './interview-panels.js';
import { pointsSection } from './story-points.js';

/**
 * The words for a refusal from the server.
 * @param {{ status: number, error?: string }} res  A failed result.
 * @returns {string}  The key under "storyai".
 */
function failureKey(res) {
  if (res.status === 0) return 'offline';
  return { ai_off: 'off', allowance: 'allowance', budget: 'budget', unavailable: 'unavailable', too_short: 'tooShort' }[/** @type {string} */ (res.error)] ?? 'unavailable';
}

/**
 * Draw a proposal's text with its changes marked.
 * @param {import('../lib/api.js').DiffPiece[]} segments  The pieces in order.
 * @returns {HTMLElement}
 */
export function diffView(segments) {
  const p = el('p', { class: 'diff' });
  for (const s of segments) {
    if (s.kind === 'same') p.append(s.text);
    else p.append(el(s.kind === 'add' ? 'ins' : 'del', { class: `diff__${s.kind}` }, [el('span', { class: 'diff__label' }, [t(s.kind === 'add' ? 'storyai.added' : 'storyai.removed')]), s.text]));
  }
  return p;
}

/**
 * @param {{ id: string, status: HTMLElement, ensureSaved: () => Promise<boolean>, hold: () => (text: string) => Promise<void> }} hooks
 *   `ensureSaved` saves typed words first and says whether the story is now on the server; `hold`, called before a change is sent,
 *   gives what then shows a kept text in the writing box and refreshes the version list.
 * @returns {{ node: HTMLElement, pending: () => boolean, refresh: (onServer: boolean) => Promise<void> }}
 */
export function aiSection({ id, status, ensureSaved, hold }) {
  const node = el('section', { class: 'ai', 'aria-labelledby': 'ai-title', hidden: '' });
  const request = /** @type {HTMLTextAreaElement} */ (el('textarea', { class: 'field__input', id: 'ai-request', rows: '3', 'aria-describedby': 'ai-request-hint' }));
  const host = el('div', { class: 'ai__host', 'aria-live': 'polite' });
  // A refused Keep, said again where the person is looking: the status line is then far above. Not announced twice.
  const refused = el('p', { class: 'ai__ask', hidden: '', 'aria-live': 'off' });
  /** Show why a Keep was refused, in view. @param {'keepStale' | 'keepFailed'} key  The message under "storyai". */
  const showRefused = (key) => {
    refused.textContent = t(`storyai.${key}`);
    refused.hidden = false;
    reveal();
    refused.scrollIntoView({ block: 'center' });
  };
  const writeBtn = button(t('storyai.write'));
  const changeBtn = button(t('storyai.change'));
  const voice = micFor(request, status);
  voice.querySelector('.voice__note:not([role])')?.remove(); // the voice notice already stands under the story box
  let busy = false;
  /** @type {Promise<'kept' | 'stale' | 'failed'> | null} The Keep under way; after 'failed' its proposal still stands. */
  let keeping = null;
  /** What came back is never left inside a closed fold. */
  const reveal = () => node.closest('details')?.setAttribute('open', '');

  /**
   * Show a proposal with Keep and Undo.
   * @param {import('../lib/api.js').Proposal & { kind: 'proposal' }} p  The proposal.
   * @param {'ai_draft' | 'ai_change'} madeBy  What it is.
   * @param {string} sent  The request that made it, or '' when none did.
   */
  const showProposal = (p, madeBy, sent) => {
    const heading = el('h3', { class: 'section-title', tabindex: '-1' }, [t(madeBy === 'ai_draft' ? 'storyai.proposalStory' : 'storyai.proposalChange')]);
    const keep = button(t('storyai.keep'), { tone: 'primary' });
    const undo = button(t('storyai.undo'));
    const send = async () => {
      keep.disabled = true; undo.disabled = true;
      const adopt = hold();
      const res = await keepChange(id, { text: p.text, made_by: madeBy, base: p.base });
      // A request already waiting for this Keep owns the words in the box, also when they match the kept ones.
      if (res.ok) { host.replaceChildren(); if (!busy && request.value.trim() === sent) request.value = ''; await adopt(res.data.text); status.textContent = t('storyai.kept'); return 'kept'; }
      status.textContent = t(res.status === 409 ? 'storyai.keepStale' : 'storyai.keepFailed');
      if (res.status === 409) { host.replaceChildren(); return 'stale'; }
      keep.disabled = false; undo.disabled = false;
      return 'failed';
    };
    keep.addEventListener('click', async () => {
      refused.hidden = true;
      keeping = send();
      const outcome = await keeping;
      keeping = null;
      // While a request waits, go() shows a stale refusal itself, after the reply it gets.
      if (outcome === 'stale' && !busy) { changeBtn.after(refused); changeBtn.focus({ preventScroll: true }); showRefused('keepStale'); }
      // The proposal stays, so the reason stands right under its buttons.
      if (outcome === 'failed') { keep.closest('.ai__row')?.after(refused); showRefused('keepFailed'); }
    });
    undo.addEventListener('click', () => { refused.hidden = true; host.replaceChildren(); status.textContent = t('storyai.undone'); changeBtn.focus(); });
    host.replaceChildren(el('div', { class: 'ai__proposal' }, [heading, el('p', { class: 'field__hint' }, [t('storyai.legend')]), diffView(p.segments), speakerFor(() => p.text, status), el('div', { class: 'ai__row' }, [keep, undo])]));
    reveal();
    heading.focus();
  };

  /**
   * Run one request to the writer or the editor and show what comes back.
   * @param {() => Promise<import('../lib/api.js').ApiResult<import('../lib/api.js').Proposal>>} run  The call.
   * @param {'ai_draft' | 'ai_change'} madeBy  What a proposal would be.
   * @param {string} [sent]  The typed request the call carries, if any.
   */
  const go = async (run, madeBy, sent = '') => {
    if (busy) return;
    busy = true; writeBtn.disabled = true; changeBtn.disabled = true;
    refused.hidden = true;
    let lost = '';
    try {
      // A Keep under way finishes first: it clears the proposal and moves the story this request is built on.
      const before = keeping ? await keeping : null;
      if (before === 'failed') return;
      // A refused Keep is news the person must still see: it stays in front of everything this request says.
      lost = before === 'stale' ? t('storyai.keepStale') : '';
      /** @param {string} [words] */
      const say = (words = '') => { status.textContent = [lost, words].filter(Boolean).join(' '); };
      host.replaceChildren();
      if (!(await ensureSaved())) { say(t('storyai.saveFirst')); return; }
      say(t('storyai.working'));
      const res = await run();
      if (!res.ok) { say(t(`storyai.${failureKey(res)}`)); return; }
      const p = res.data;
      say();
      if (p.kind === 'proposal') showProposal(p, madeBy, sent);
      else if (p.kind === 'help') { const panel = helpPanel(); host.replaceChildren(panel); reveal(); /** @type {HTMLElement} */ (panel.querySelector('h2')).focus(); }
      else if (p.kind === 'ask') { host.replaceChildren(el('p', { class: 'ai__ask' }, [`${t('storyai.asks')} ${p.question}`]), el('p', { class: 'field__hint' }, [t('storyai.askAnswer')])); reveal(); request.focus(); }
      else say(t('storyai.declined'));
    } finally {
      busy = false; writeBtn.disabled = false; changeBtn.disabled = false;
      // Last, after a reply has taken the focus, so the message is what stays in view.
      if (lost) { changeBtn.after(refused); showRefused('keepStale'); }
    }
  };

  writeBtn.addEventListener('click', () => go(() => writeStory({ entry_id: id }), 'ai_draft'));
  changeBtn.addEventListener('click', () => {
    const asked = request.value.trim();
    if (!asked) { status.textContent = t('storyai.empty'); request.focus(); return; }
    go(() => editStory(id, asked), 'ai_change', asked);
  });

  const points = pointsSection({ id, status, ensureSaved, hold, failure: failureKey });
  node.append(
    el('h2', { class: 'section-title', id: 'ai-title' }, [t('storyai.title')]),
    el('p', { class: 'field__hint' }, [t('storyai.intro')]),
    writeBtn,
    el('p', { class: 'field__hint' }, [t('storyai.writeHint')]),
    el('div', { class: 'field' }, [el('label', { class: 'field__label', for: 'ai-request' }, [t('storyai.requestLabel')]), el('p', { class: 'field__hint', id: 'ai-request-hint' }, [t('storyai.requestHint')]), request, voice]),
    changeBtn,
    refused,
    host,
    ...points.nodes,
  );
  let asked = false;
  return {
    node,
    /** True while the helper works, or shows something that waits for the person. */
    pending: () => busy || points.busy() || !!node.querySelector('.ai__host > *'),
    /** Show the helper only for a story on the server, and only when the model is switched on. */
    async refresh(onServer) {
      if (!onServer) { node.hidden = true; return; }
      if (!asked) { asked = true; const s = await interviewStatus(); node.hidden = !(s.ok && s.data.available); if (!node.hidden) await points.resume(); }
    },
  };
}
