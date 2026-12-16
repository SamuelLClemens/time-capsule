/**
 * The short notes of earlier interviews (slice 11, part 2, docs/plan/interviewing.md, "Memory between interviews"): the
 * person reads each one, hears it, and deletes it. A delete is never final on the spot: Undo brings the note back, with
 * no time limit and no confirm dialog. The notes are private; the next interview follows up on them.
 */
import { deleteNote, restoreNote } from '../lib/api.js';
import { formatMoment } from '../lib/dates.js';
import { getLanguage, t } from '../lib/i18n.js';
import { button, el } from '../lib/ui.js';
import { speakerFor } from '../lib/voice-ui.js';

/**
 * One note with Delete (and then Undo).
 * @param {import('../lib/api.js').Note} note  The note.
 * @param {HTMLElement} status  The status line.
 * @returns {HTMLElement}  A list item.
 */
export function noteItem(note, status) {
  const item = el('li', { class: 'itv__answer' });
  const showNote = () => {
    const del = button(t('notes.delete'));
    del.addEventListener('click', async () => {
      del.disabled = true;
      const res = await deleteNote(note.id);
      if (!res.ok) { status.textContent = t('notes.failed'); del.disabled = false; return; }
      status.textContent = t('notes.deleted');
      const undo = button(t('notes.undo'));
      undo.addEventListener('click', async () => {
        undo.disabled = true;
        const back = await restoreNote(note.id, note.summary);
        if (!back.ok) { status.textContent = t('notes.failed'); undo.disabled = false; return; }
        status.textContent = t('notes.restored');
        showNote();
        /** @type {HTMLElement} */ (item.querySelector('.btn')).focus();
      });
      item.replaceChildren(el('p', { class: 'field__hint' }, [t('notes.deleted')]), undo);
      undo.focus();
    });
    item.replaceChildren(
      el('p', { class: 'field__hint' }, [formatMoment(note.created_at, getLanguage())]),
      el('p', { class: 'itv__text' }, [note.summary]),
      speakerFor(() => note.summary, status),
      del,
    );
  };
  showNote();
  return item;
}

/**
 * The list of notes, with a heading and a plain explanation.
 * @param {import('../lib/api.js').Note[]} notes  The notes (at least one).
 * @param {HTMLElement} status  The status line.
 * @param {{ id: string, title: string, hint: string }} words  The heading id and the two texts.
 * @returns {HTMLElement}
 */
export function notesSection(notes, status, words) {
  return el('section', { class: 'itv__panel', 'aria-labelledby': words.id }, [
    el('h2', { class: 'section-title', id: words.id }, [words.title]),
    el('p', { class: 'field__hint' }, [words.hint]),
    el('ol', { class: 'itv__answers' }, notes.map((n) => noteItem(n, status))),
  ]);
}
