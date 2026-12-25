/**
 * A saved story as it opens: a white sheet with its title, date, photos and words, then Read aloud and "Change
 * something". Nothing here edits; entry.js shows this view only when no unsaved words or open question wait.
 */
import { listPhotos } from '../lib/api.js';
import { formatDate } from '../lib/dates.js';
import { getLanguage, t } from '../lib/i18n.js';
import { seasideIcon, seasideScene } from '../lib/scenery.js';
import { land } from '../lib/seaside.js';
import { button, el } from '../lib/ui.js';
import { speakerFor } from '../lib/voice-ui.js';

/**
 * The first sentence, cut at a word if it is long (the same rule as the shelf on Home).
 * @param {string} text  The story.
 * @returns {string}
 */
function firstWords(text) {
  const clean = text.replace(/\s+/g, ' ').trim();
  const stop = clean.search(/[.!?\u2026]\s|[.!?\u2026]$/);
  const one = stop > 0 ? clean.slice(0, stop + 1) : clean;
  return one.length <= 70 ? one : `${one.slice(0, 70).replace(/\s+\S*$/, '')}\u2026`;
}

/**
 * @param {{ id: string, date: string, text: string, language: string, status: HTMLElement, onServer: boolean, onChange: () => void }} story
 *   `language` is the story's own, so it is read aloud in it. Photos are asked for only when `onServer`.
 * @returns {{ nodes: HTMLElement[], title: HTMLElement }}  The screen's main part, and the heading that takes focus after a save.
 */
export function readView({ id, date, text, language, status, onServer, onChange }) {
  const when = formatDate(date, getLanguage());
  const first = firstWords(text);
  // A story that is one short line would otherwise be its own title: the date names it then.
  const short = first === text.trim();
  const title = el('h2', { class: 'storyread__title', tabindex: '-1', dir: 'auto' }, [short ? when : first]);
  const pictures = el('div', { class: 'storyread__photos' });
  const scene = seasideScene();
  const sheet = el('article', { class: 'storyread' }, [
    title,
    ...(short ? [] : [el('p', { class: 'storyread__date' }, [when])]),
    pictures,
    el('p', { class: 'storyread__text', dir: 'auto' }, [text]),
  ]);
  if (onServer) {
    listPhotos(id).then((res) => {
      if (!res.ok || !res.data.photos?.length) return;
      scene.remove();
      res.data.photos.forEach((p, i) => pictures.append(el('img', { class: 'storyread__photo', src: `/api/media/${encodeURIComponent(p.id)}`, alt: `${t('photos.alt')} ${i + 1}`, width: String(p.width), height: String(p.height) })));
    });
  }

  const read = speakerFor(() => text, status, language);
  read.classList.add('btn--primary');
  const change = button(t('entry.change'));
  change.classList.add('story-change');
  change.prepend(seasideIcon('pencil'));
  change.addEventListener('click', onChange);
  const back = el('a', { class: 'btn', href: '#timeline' }, [seasideIcon('pages'), t('entry.back')]);
  return { nodes: [status, scene, sheet, land([read]), el('div', { class: 'boxes' }, [change, back])], title };
}
