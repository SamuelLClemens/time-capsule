/**
 * The story writer's rules, all pure (slice 11, docs/plan/editing.md). The model only proposes; these checks run on
 * what it proposes before the person ever sees it, so "the AI never invents facts" and "a change touches only the part
 * asked for" are enforced in code, not left to the prompt:
 *   - a draft or a change may not add a number, a year or a capitalised name that is in neither the person's own words
 *     nor their request (`inventedTokens`);
 *   - a draft must keep the person's own phrases (`phraseRetention`) and may not grow much longer (`checkDraft`);
 *   - a change comes as find-and-replace pairs; each `find` must occur exactly once in the story, and the story is
 *     rebuilt by splicing, so every untouched character stays byte-identical (`applyChanges`).
 */

/** Longest story the app keeps, in characters (the same limit as entries). */
export const MAX_STORY = 20000;
/** Longest request the person may type or say to change a story. */
export const MAX_REQUEST = 600;
/** Fewest answers before a first short draft is written. */
export const MIN_DRAFT_ANSWERS = 3;
/** The share of the person's three-word phrases a draft must keep. */
export const MIN_RETENTION = 0.5;
/** A draft may be at most this many times as long as the words it came from, plus a small allowance. */
const GROWTH = 1.5;
const MAX_CHANGES = 5;
const MAX_FIND = 600;

/**
 * @param {string} text  Any text.
 * @returns {string[]}  Its words, lower case, without punctuation.
 */
function words(text) {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu) ?? []);
}

/**
 * How many of the person's own three-word phrases the story still holds.
 * @param {string} source  The person's words.
 * @param {string} story  The proposed story.
 * @returns {{ kept: number, total: number, ratio: number }}  Distinct three-word runs of the source, and how many occur in the story (a source of under three words counts its single words).
 */
export function phraseRetention(source, story) {
  const a = words(source);
  const size = a.length >= 3 ? 3 : 1;
  const runs = (/** @type {string[]} */ w) => {
    const set = new Set();
    for (let i = 0; i + size <= w.length; i += 1) set.add(w.slice(i, i + size).join(' '));
    return set;
  };
  const mine = runs(a);
  const theirs = runs(words(story));
  let kept = 0;
  for (const run of mine) if (theirs.has(run)) kept += 1;
  return { kept, total: mine.size, ratio: mine.size ? kept / mine.size : 1 };
}

/**
 * Numbers and capitalised names in `output` that are in none of the allowed texts.
 * @param {string} output  What the model wrote.
 * @param {string[]} allowed  The person's words (and their request): everything the model may rely on.
 * @returns {string[]}  The invented tokens (empty when there are none). A name at the start of a sentence is not
 *   counted, since any word is capitalised there; scripts without capitals are checked for numbers only.
 */
export function inventedTokens(output, allowed) {
  const pool = allowed.join('\n');
  const lowerWords = new Set(words(pool));
  const numbers = new Set(pool.match(/\d+/g) ?? []);
  /** @type {string[]} */
  const bad = [];
  for (const n of output.match(/\d+/g) ?? []) if (!numbers.has(n)) bad.push(n);
  for (const m of output.matchAll(/\p{Lu}\p{L}+/gu)) {
    const before = output.slice(0, m.index);
    if (/(?:^|[.!?\u2026]\s+|\n\s*|["\u201c(]\s*)$/u.test(before) || before.trim() === '') continue; // first word of a sentence
    if (!lowerWords.has(m[0].toLowerCase())) bad.push(m[0]);
  }
  return [...new Set(bad)];
}

/**
 * Check a draft before the person sees it.
 * @param {string} source  The person's own words, joined.
 * @param {string} draft  What the model wrote.
 * @returns {{ ok: true, retention: { kept: number, total: number, ratio: number } } | { ok: false, reason: 'empty' | 'too_long' | 'invented' | 'rewritten', detail?: string[] }}
 */
export function checkDraft(source, draft) {
  const text = draft.trim();
  if (!text) return { ok: false, reason: 'empty' };
  if (text.length > MAX_STORY || words(text).length > words(source).length * GROWTH + 20) return { ok: false, reason: 'too_long' };
  const bad = inventedTokens(text, [source]);
  if (bad.length) return { ok: false, reason: 'invented', detail: bad };
  const retention = phraseRetention(source, text);
  if (retention.ratio < MIN_RETENTION) return { ok: false, reason: 'rewritten' };
  return { ok: true, retention };
}

/**
 * Read the editor's reply: JSON with a list of changes, or one question back.
 * @param {string} raw  The model's text.
 * @returns {{ changes: { find: string, with: string }[] } | { ask: string } | null}  Null when it is neither.
 */
export function parseEdit(raw) {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  let data;
  try { data = JSON.parse(raw.slice(start, end + 1)); } catch { return null; }
  if (!data || typeof data !== 'object') return null;
  if (typeof data.ask === 'string' && data.ask.trim() && !Array.isArray(data.changes)) return { ask: data.ask.trim().slice(0, 300) };
  if (!Array.isArray(data.changes) || data.changes.length < 1 || data.changes.length > MAX_CHANGES) return null;
  /** @type {{ find: string, with: string }[]} */
  const changes = [];
  for (const c of data.changes) {
    if (!c || typeof c.find !== 'string' || typeof c.with !== 'string' || !c.find || c.find.length > MAX_FIND || c.with.length > MAX_FIND * 2 || c.find === c.with) return null;
    changes.push({ find: c.find, with: c.with });
  }
  return { changes };
}

/**
 * Apply find-and-replace changes to a story. Each `find` must occur exactly once and no two may overlap, so the rest of
 * the story is never touched.
 * @param {string} story  The current story.
 * @param {{ find: string, with: string }[]} changes  The changes.
 * @param {string} request  What the person asked (their words count as allowed facts).
 * @returns {{ ok: true, text: string } | { ok: false, reason: 'not_found' | 'ambiguous' | 'overlap' | 'invented' | 'too_long' }}
 */
export function applyChanges(story, changes, request) {
  /** @type {{ at: number, find: string, with: string }[]} */
  const spots = [];
  for (const c of changes) {
    const at = story.indexOf(c.find);
    if (at < 0) return { ok: false, reason: 'not_found' };
    if (story.indexOf(c.find, at + 1) >= 0) return { ok: false, reason: 'ambiguous' };
    spots.push({ at, find: c.find, with: c.with });
  }
  spots.sort((p, q) => p.at - q.at);
  for (let i = 1; i < spots.length; i += 1) if (spots[i].at < spots[i - 1].at + spots[i - 1].find.length) return { ok: false, reason: 'overlap' };
  if (inventedTokens(spots.map((s) => s.with).join('\n'), [story, request]).length) return { ok: false, reason: 'invented' };
  let out = '';
  let from = 0;
  for (const s of spots) { out += story.slice(from, s.at) + s.with; from = s.at + s.find.length; }
  out += story.slice(from);
  return out.length > MAX_STORY ? { ok: false, reason: 'too_long' } : { ok: true, text: out };
}

/** Most points to confirm after one story, and the longest question, answer label and summary (characters). */
export const MAX_POINTS = 4;
export const MAX_QUESTION = 300;
export const MAX_LABEL = 80;
export const MAX_SUMMARY = 600;
const MAX_CHOICES = 3;

/**
 * Read the model's list of points to confirm: JSON { points: [{ kind, question, choices: [{ label, find, with }], cites: ["S1"] }] }.
 * Pure shape checks only (a cite is kept as written, so the caller can drop a point that names anything it never showed); who may be cited, the facts and the exact placement are checked by the caller.
 * @param {string} raw  The model's text.
 * @returns {{ kind: 'date' | 'name' | 'detail', question: string, choices: { label: string, find: string, with: string }[], cites: string[] }[] | null}  Null when it is not that shape; an empty list when there is nothing to confirm.
 */
export function parseSuggestions(raw) {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  let data;
  try { data = JSON.parse(raw.slice(start, end + 1)); } catch { return null; }
  if (!data || !Array.isArray(data.points)) return null;
  /** @type {{ kind: 'date' | 'name' | 'detail', question: string, choices: { label: string, find: string, with: string }[], cites: string[] }[]} */
  const out = [];
  for (const p of data.points.slice(0, MAX_POINTS)) {
    if (!p || !['date', 'name', 'detail'].includes(p.kind) || typeof p.question !== 'string') continue;
    const question = p.question.trim();
    if (!question || question.length > MAX_QUESTION) continue;
    const choices = [];
    let valid = true;
    for (const c of Array.isArray(p.choices) ? p.choices.slice(0, MAX_CHOICES) : []) {
      if (!c || typeof c.label !== 'string' || !c.label.trim() || c.label.length > MAX_LABEL || typeof (c.find ?? '') !== 'string' || typeof (c.with ?? '') !== 'string' || Boolean(c.find) !== Boolean(c.with) || (c.find ?? '').length > MAX_FIND || (c.with ?? '').length > MAX_FIND || (c.find && c.find === c.with)) { valid = false; break; }
      choices.push({ label: c.label.trim(), find: c.find ?? '', with: c.with ?? '' });
    }
    if (!valid || (p.kind !== 'detail' && choices.length < 1)) continue;
    const cites = Array.isArray(p.cites) ? [...new Set(p.cites.filter((/** @type {unknown} */ x) => typeof x === 'string' && x.length <= 40))] : [];
    out.push({ kind: p.kind, question, choices, cites: /** @type {string[]} */ (cites) });
  }
  return out;
}
