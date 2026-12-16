/**
 * Points to confirm (slice 11, part 2, docs/plan/editing.md). After a story is written the AI may list a few points to
 * check, shown ONE at a time with answers to tap and a Skip. Nothing changes without the person's yes: an answer that
 * changes the story becomes a new version made by 'suggestion' (`entry_versions`), "as written" and Skip change nothing.
 * Reused, not copied: the model call with its allowance, budget and refund (`ask` in `story.js`), the safety words, the
 * exact find-and-replace (`applyChanges`) and the invented-fact check (`story_rules.js`), `canAccess`.
 *
 * Who may be cited: the model is shown only the person's OTHER stories in the same profile that are readable and not
 * deleted, each as a label (S1, S2, ...). It cannot name an id, and a point that cites any other label is dropped. The
 * cites are checked AGAIN on every read and every answer, so a story deleted after the question was made takes the
 * question with it (it is hidden, never shown with a missing or foreign story). `scripts/test_suggestions.mjs` proves it.
 */
import { b64url } from './crypto.js';
import { canAccess } from './access.js';
import { getEntry, MAX_TEXT, updateEntry } from './entries.js';
import { detectPainful, detectSelfHarm } from './interview_rules.js';
import { ask } from './story.js';
import { applyChanges, inventedTokens, parseSuggestions } from './story_rules.js';
import { suggesterMessages, suggesterPrompt } from '../_prompts/suggester.js';

/** @typedef {import('./db.js').Env} Env */
/** @typedef {import('./session.js').User} User */
/** @typedef {import('./ai.js').AiClient} AiClient */
/** @typedef {{ ok: false, error: 'not_found' | 'bad_input' | 'consent_required' | 'ai_off' | 'allowance' | 'budget' | 'unavailable' | 'stale' | 'too_short' }} Failure */
/**
 * @typedef {Object} Point
 * @property {string} id
 * @property {'date' | 'name' | 'detail'} kind
 * @property {string} question
 * @property {{ label: string, changes: boolean }[]} choices  The answers to tap, in order (the index is the answer).
 * @property {{ id: string, occurred_at: string }[]} cites  The other stories the question mentions, all readable now.
 * @property {number} remaining  Open points still to go, this one included.
 */

/** Other stories compared with, how much of each is sent, and the longest list. */
const MAX_OTHERS = 8;
const OTHER_CHARS = 1500;

/**
 * @param {Env} env  The Functions environment.
 * @returns {D1Database}  The database (callers asked canAccess first).
 */
function db(env) {
  return /** @type {D1Database} */ (env.DB);
}

/**
 * Stories the person can read right now among the given ids: their own, not deleted. The one place that decides.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string[]} ids  Story ids (from stored cites).
 * @returns {Promise<Map<string, { occurred_at: string, text: string }>>}  Only the readable ones.
 */
async function readable(env, user, ids) {
  /** @type {Map<string, { occurred_at: string, text: string }>} */
  const out = new Map();
  for (const id of ids) {
    if (!(await canAccess(env, user, 'entry', id, 'read'))) continue;
    const row = await db(env).prepare('SELECT occurred_at, text FROM entries WHERE id = ? AND deleted_at IS NULL').bind(id).first();
    if (row) out.set(id, { occurred_at: String(row.occurred_at), text: String(row.text) });
  }
  return out;
}

/**
 * @param {string} raw  A stored JSON list.
 * @returns {unknown[]}  The list, or empty when it is damaged.
 */
function list(raw) {
  try { const v = JSON.parse(raw); return Array.isArray(v) ? v : []; } catch { return []; }
}

/**
 * Ask the model for points to confirm about one story, and store the ones that pass every check. If points are still
 * open for the story, they are returned and no model call is made.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {{ entry_id?: unknown, consent?: unknown }} input  The story; `consent` must be true.
 * @param {AiClient | null} client  The model client, or null while AI is off.
 * @returns {Promise<{ ok: true, kind: 'points', count: number } | { ok: true, kind: 'none' | 'declined' | 'help' } | Failure>}  `count` is the open points now.
 */
export async function makeSuggestions(env, user, input, client) {
  if (typeof input.entry_id !== 'string') return { ok: false, error: 'bad_input' };
  const entry = await getEntry(env, user, input.entry_id);
  if (!entry || !(await canAccess(env, user, 'entry', entry.id, 'write'))) return { ok: false, error: 'not_found' };
  if (input.consent !== true) return { ok: false, error: 'consent_required' };
  const open = await db(env).prepare("SELECT COUNT(*) AS n FROM suggestions WHERE entry_id = ? AND status = 'open'").bind(entry.id).first();
  if (Number(open?.n ?? 0) > 0) return { ok: true, kind: 'points', count: Number(open?.n) };
  if (!entry.text.trim() || entry.text.length > MAX_TEXT) return { ok: false, error: 'bad_input' };
  if (detectSelfHarm(entry.text)) return { ok: true, kind: 'help' };

  const { results } = await db(env).prepare(
    'SELECT e.id, e.occurred_at, e.text FROM entries e JOIN profiles p ON p.id = e.profile_id WHERE p.user_id = ? AND e.profile_id = ? AND e.id != ? AND e.deleted_at IS NULL ORDER BY e.updated_at DESC, e.id LIMIT 30',
  ).bind(user.id, entry.profile_id, entry.id).all();
  const others = /** @type {{ id: string, occurred_at: string, text: string }[]} */ (/** @type {unknown} */ (results ?? []))
    .filter((o) => !detectSelfHarm(o.text) && !detectPainful(o.text)).slice(0, MAX_OTHERS)
    .map((o, i) => ({ label: `S${i + 1}`, id: o.id, occurredAt: o.occurred_at, text: o.text.slice(0, OTHER_CHARS) }));
  const byLabel = new Map(others.map((o) => [o.label, o]));

  const got = await ask(env, user, client, { system: suggesterPrompt({ language: entry.language }), messages: suggesterMessages(entry.text, others), maxTokens: 1500 });
  if (!got.ok) return got;
  const parsed = parseSuggestions(got.text);
  if (!parsed) return { ok: true, kind: 'declined' };

  const { results: before } = await db(env).prepare('SELECT question FROM suggestions WHERE entry_id = ?').bind(entry.id).all();
  const seen = new Set(/** @type {{ question: string }[]} */ (/** @type {unknown} */ (before ?? [])).map((r) => r.question));
  const now = Math.floor(Date.now() / 1000);
  let count = 0;
  for (const p of parsed) {
    if (seen.has(p.question) || detectPainful(p.question)) continue;
    const cited = p.cites.map((c) => byLabel.get(c));
    if (cited.some((c) => !c) || (p.kind === 'date' && cited.length === 0)) continue; // a label that was never shown, or a date question with nothing to compare
    const sources = /** @type {NonNullable<typeof cited[number]>[]} */ (cited);
    const pool = [entry.text, ...sources.map((s) => s.text)];
    const spoken = [p.question, ...p.choices.flatMap((c) => [c.label, c.with])].join('\n');
    if (inventedTokens(spoken, pool).length) continue;
    const request = sources.map((s) => s.text).join('\n');
    if (p.choices.some((c) => c.find && !applyChanges(entry.text, [{ find: c.find, with: c.with }], request).ok)) continue;
    await db(env).prepare('INSERT INTO suggestions (id, entry_id, kind, question, choices, cites, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(b64url(crypto.getRandomValues(new Uint8Array(16))), entry.id, p.kind, p.question, JSON.stringify(p.choices), JSON.stringify(sources.map((s) => s.id)), 'open', now).run();
    seen.add(p.question);
    count += 1;
  }
  return count ? { ok: true, kind: 'points', count } : { ok: true, kind: 'none' };
}

/**
 * The next point to confirm for a story, with the other stories it mentions looked up fresh. A point whose cited story
 * can no longer be read (deleted, or not theirs) is left out.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} entryId  The story.
 * @returns {Promise<{ point: Point | null } | null>}  Null when the story is not theirs.
 */
export async function nextSuggestion(env, user, entryId) {
  if (!(await canAccess(env, user, 'entry', entryId, 'read')) || !(await getEntry(env, user, entryId))) return null;
  const { results } = await db(env).prepare("SELECT id, kind, question, choices, cites FROM suggestions WHERE entry_id = ? AND status = 'open' ORDER BY created_at, rowid").bind(entryId).all();
  const rows = /** @type {{ id: string, kind: 'date' | 'name' | 'detail', question: string, choices: string, cites: string }[]} */ (/** @type {unknown} */ (results ?? []));
  /** @type {Point[]} */
  const shown = [];
  for (const r of rows) {
    const ids = /** @type {string[]} */ (list(r.cites)).filter((x) => typeof x === 'string');
    const seen = await readable(env, user, ids);
    if (ids.some((x) => !seen.has(x))) continue;
    const choices = /** @type {{ label: string, find: string }[]} */ (list(r.choices)).map((c) => ({ label: String(c.label), changes: Boolean(c.find) }));
    shown.push({ id: r.id, kind: r.kind, question: r.question, choices, cites: ids.map((x) => ({ id: x, occurred_at: /** @type {{ occurred_at: string }} */ (seen.get(x)).occurred_at })), remaining: 0 });
  }
  const point = shown[0] ?? null;
  if (point) point.remaining = shown.length;
  return { point };
}

/**
 * The person's answer to one point: a tapped choice (a number) or 'skip'. A choice that changes the story is applied to
 * the story AS IT IS NOW (the same find must still occur exactly once) and saved as a new version.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} id  The point.
 * @param {{ choice?: unknown }} input  `choice`: the index of a tapped answer, or 'skip'.
 * @returns {Promise<{ ok: true, changed: boolean, text: string } | Failure>}  `text` is the story after the answer.
 */
export async function answerSuggestion(env, user, id, input) {
  const row = /** @type {{ entry_id: string, choices: string, cites: string, status: string } | null} */ (/** @type {unknown} */ (
    await db(env).prepare('SELECT entry_id, choices, cites, status FROM suggestions WHERE id = ?').bind(id).first()));
  if (!row || !(await canAccess(env, user, 'entry', row.entry_id, 'write'))) return { ok: false, error: 'not_found' };
  const entry = await getEntry(env, user, row.entry_id);
  if (!entry) return { ok: false, error: 'not_found' };
  if (row.status !== 'open') return { ok: false, error: 'stale' };
  const ids = /** @type {string[]} */ (list(row.cites)).filter((x) => typeof x === 'string');
  const seen = await readable(env, user, ids);
  if (ids.some((x) => !seen.has(x))) return { ok: false, error: 'not_found' }; // the story it mentions is gone: the point is too
  if (input.choice === 'skip') {
    await db(env).prepare("UPDATE suggestions SET status = 'skipped' WHERE id = ? AND status = 'open'").bind(id).run();
    return { ok: true, changed: false, text: entry.text };
  }
  const choices = /** @type {{ label: string, find: string, with: string }[]} */ (list(row.choices));
  const choice = Number.isInteger(input.choice) ? choices[/** @type {number} */ (input.choice)] : undefined;
  if (!choice) return { ok: false, error: 'bad_input' };
  if (!choice.find) {
    await db(env).prepare("UPDATE suggestions SET status = 'yes' WHERE id = ? AND status = 'open'").bind(id).run();
    return { ok: true, changed: false, text: entry.text };
  }
  const applied = applyChanges(entry.text, [{ find: choice.find, with: choice.with }], [...seen.values()].map((s) => s.text).join('\n'));
  if (!applied.ok) return { ok: false, error: 'stale' }; // the story moved on: never a silent or partial change
  const saved = await updateEntry(env, user, entry.id, { text: applied.text }, 'suggestion');
  if (!saved.ok) return { ok: false, error: 'not_found' };
  await db(env).prepare("UPDATE suggestions SET status = 'yes' WHERE id = ? AND status = 'open'").bind(id).run();
  return { ok: true, changed: true, text: saved.entry.text };
}
