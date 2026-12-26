/**
 * Points to confirm on the story screen (slice 11, part 2, docs/plan/editing.md): after a story is written, the AI may
 * list a few points to check, shown ONE at a time with answers to tap and a Skip. Nothing changes without a tap: an
 * answer that changes the story becomes a new version (the version list refreshes), "as written" and Skip change nothing.
 * Every question has a speaker. The other story a point mentions is named by its date and is a plain link.
 */
import { answerPoint, askPoints, nextPoint } from '../lib/api.js';
import { t } from '../lib/i18n.js';
import { button, el } from '../lib/ui.js';
import { speakerFor } from '../lib/voice-ui.js';
import { helpPanel } from './interview-panels.js';

/**
 * @param {{ id: string, status: HTMLElement, ensureSaved: () => Promise<boolean>, hold: () => (text: string) => Promise<void>, failure: (res: { status: number, error?: string }) => string }} hooks
 *   `ensureSaved`, `hold` and `failure` are the same helpers the writing helper uses.
 * @returns {{ nodes: HTMLElement[], busy: () => boolean, resume: () => Promise<void> }}  The elements to place, whether a request is under way,
 *   and a call that shows a point left open from an earlier visit.
 */
export function pointsSection({ id, status, ensureSaved, hold, failure }) {
  const check = button(t('storyai.points'));
  const host = el('div', { class: 'ai__host', 'aria-live': 'polite' });
  let busy = false;

  /** Show the next open point, or say there is none. @param {boolean} first  True right after asking. */
  const show = async (first) => {
    const res = await nextPoint(id);
    if (!res.ok) { status.textContent = t(`storyai.${failure(res)}`); return; }
    const point = res.data.point;
    if (!point) { host.replaceChildren(); status.textContent = t(first ? 'storyai.pointsNone' : 'storyai.pointsDone'); check.focus(); return; }
    const heading = el('h3', { class: 'section-title', tabindex: '-1' }, [`${t('storyai.pointTitle')} (${point.remaining})`]);
    const parts = [heading, el('p', { class: 'ai__ask' }, [point.question]), speakerFor(() => point.question, status)];
    if (point.cites.length) {
      parts.push(el('p', { class: 'field__hint' }, [t('storyai.pointsAlso'), ' ', ...point.cites.flatMap((c, i) => [...(i ? [', '] : []), el('a', { href: `#entry?id=${encodeURIComponent(c.id)}` }, [c.occurred_at])])]));
    }
    parts.push(el('p', { class: 'field__hint' }, [t('storyai.pointsSafe')]));
    const buttons = /** @type {HTMLButtonElement[]} */ ([]);
    const answer = async (/** @type {number | 'skip'} */ choice, /** @type {boolean} */ own) => {
      for (const b of buttons) b.disabled = true;
      const adopt = hold();
      const done = await answerPoint(point.id, choice);
      if (!done.ok) {
        status.textContent = t(done.status === 409 ? 'storyai.pointsStale' : done.status === 404 ? 'storyai.pointsGone' : `storyai.${failure(done)}`);
        if (done.status === 409 || done.status === 404) { await show(false); return; }
        for (const b of buttons) b.disabled = false;
        return;
      }
      if (done.data.changed) { await adopt(done.data.text); status.textContent = t('storyai.pointsChanged'); } else status.textContent = t(choice === 'skip' ? 'storyai.pointsSkipped' : 'storyai.pointsKept');
      await show(false);
      if (own) document.getElementById('story')?.focus();
    };
    const row = el('div', { class: 'ai__row' });
    point.choices.forEach((c, i) => { const b = button(c.label, { tone: i === 0 ? 'primary' : undefined }); b.addEventListener('click', () => answer(i, false)); buttons.push(b); row.append(b); });
    if (point.kind === 'detail' || !point.choices.length) { const own = button(t('storyai.pointsSelf')); own.addEventListener('click', () => answer('skip', true)); buttons.push(own); row.append(own); }
    const skip = button(t('storyai.pointsSkip'));
    skip.addEventListener('click', () => answer('skip', false));
    buttons.push(skip);
    row.append(skip);
    host.replaceChildren(el('div', { class: 'ai__proposal' }, [...parts, row]));
    host.closest('details')?.setAttribute('open', '');
    heading.focus();
  };

  check.addEventListener('click', async () => {
    if (busy) return;
    busy = true; check.disabled = true;
    host.replaceChildren();
    try {
      if (!(await ensureSaved())) { status.textContent = t('storyai.saveFirst'); return; }
      status.textContent = t('storyai.working');
      const res = await askPoints(id);
      if (!res.ok) { status.textContent = t(`storyai.${failure(res)}`); return; }
      status.textContent = '';
      const kind = res.data.kind;
      if (kind === 'points') await show(true);
      else if (kind === 'help') { const panel = helpPanel(); host.replaceChildren(panel); host.closest('details')?.setAttribute('open', ''); /** @type {HTMLElement} */ (panel.querySelector('h2')).focus(); }
      else status.textContent = t(kind === 'none' ? 'storyai.pointsNone' : 'storyai.declined');
    } finally { busy = false; check.disabled = false; }
  });

  return {
    nodes: [el('h3', { class: 'section-title' }, [t('storyai.pointsTitle')]), el('p', { class: 'field__hint' }, [t('storyai.pointsHint')]), check, host],
    busy: () => busy,
    resume: async () => {
      busy = true;
      try { const res = await nextPoint(id); if (res.ok && res.data.point) await show(false); } finally { busy = false; }
    },
  };
}
