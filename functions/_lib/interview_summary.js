/**
 * Interview summaries (slice 11, part 2, docs/plan/interviewing.md, "Memory between interviews"). After an interview a
 * short note of what it covered is saved in `interviews.summary`; the person can read it and delete it, and the next
 * interview of the same profile follows up on it. Never shared with a circle. Meaning of the column (migration 0008):
 * NULL = none yet, '' = the person deleted it (never made again, never sent to the model), text = the note.
 * Reused, not copied: `ask` (allowance, budget, refund) and `answersOf` (so an answer marked painful or left out is
 * never in the source) from `story.js`, the safety words, `inventedTokens`. The note is made only after a normal end
 * (status 'done'): a stopped interview (self-harm help) gets none.
 */
import { canAccess } from './access.js';
import { detectPainful, detectSelfHarm } from './interview_rules.js';
import { ask, answersOf } from './story.js';
import { MAX_SUMMARY, inventedTokens } from './story_rules.js';
import { summaryMessages, summaryPrompt } from '../_prompts/summary.js';

/** @typedef {import('./db.js').Env} Env */
/** @typedef {import('./session.js').User} User */
/** @typedef {import('./ai.js').AiClient} AiClient */
/** @typedef {{ ok: false, error: 'not_found' | 'bad_input' | 'consent_required' | 'ai_off' | 'allowance' | 'budget' | 'unavailable' | 'stale' | 'too_short' }} Failure */

/** Notes from earlier interviews that the next one gets. */
const MEMORY_LIMIT = 5;

/**
 * @param {Env} env  The Functions environment.
 * @returns {D1Database}  The database (callers asked canAccess first).
 */
function db(env) {
  return /** @type {D1Database} */ (env.DB);
}

/**
 * Make and save the note for a finished interview. A note that exists (or that the person deleted) is returned as it is,
 * with no model call.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} id  The interview.
 * @param {{ consent?: unknown }} input  `consent` must be true.
 * @param {AiClient | null} client  The model client, or null while AI is off.
 * @returns {Promise<{ ok: true, kind: 'saved' | 'exists', summary: string } | { ok: true, kind: 'deleted' | 'none' | 'declined' } | Failure>}
 */
export async function makeSummary(env, user, id, input, client) {
  if (!(await canAccess(env, user, 'interview', id, 'write'))) return { ok: false, error: 'not_found' };
  const row = await db(env).prepare('SELECT language, status, summary FROM interviews WHERE id = ?').bind(id).first();
  if (!row) return { ok: false, error: 'not_found' };
  if (input.consent !== true) return { ok: false, error: 'consent_required' };
  if (row.summary === '') return { ok: true, kind: 'deleted' };
  if (typeof row.summary === 'string') return { ok: true, kind: 'exists', summary: row.summary };
  if (row.status !== 'done') return { ok: true, kind: 'none' };
  const source = (await answersOf(env, id)).join('\n\n');
  if (!source.trim() || detectSelfHarm(source)) return { ok: true, kind: 'none' };
  const got = await ask(env, user, client, { system: summaryPrompt({ language: String(row.language) }), messages: summaryMessages(source), maxTokens: 400 });
  if (!got.ok) return got;
  const text = got.text.trim();
  if (!text || text.length > MAX_SUMMARY || inventedTokens(text, [source]).length || detectPainful(text)) return { ok: true, kind: 'declined' };
  // Only while still empty: a delete that landed first is never overwritten.
  await db(env).prepare('UPDATE interviews SET summary = ? WHERE id = ? AND summary IS NULL').bind(text, id).run();
  const after = await db(env).prepare('SELECT summary FROM interviews WHERE id = ?').bind(id).first();
  return after?.summary === text ? { ok: true, kind: 'saved', summary: text } : { ok: true, kind: 'deleted' };
}

/**
 * Every note the person can read, newest first.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @returns {Promise<{ id: string, created_at: number, summary: string }[]>}  Their own notes only (profiles they own).
 */
export async function listSummaries(env, user) {
  if (!env.DB) return [];
  const { results } = await db(env).prepare(
    "SELECT i.id, i.created_at, i.summary FROM interviews i JOIN profiles p ON p.id = i.profile_id WHERE p.user_id = ? AND i.summary IS NOT NULL AND i.summary != '' ORDER BY i.created_at DESC, i.id LIMIT 50",
  ).bind(user.id).all();
  return /** @type {{ id: string, created_at: number, summary: string }[]} */ (/** @type {unknown} */ (results ?? []));
}

/**
 * Delete a note: it is blanked and never made again or sent to the model. Undo (`restoreSummary`) has no time limit.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} id  The interview.
 * @returns {Promise<{ ok: true } | Failure>}
 */
export async function deleteSummary(env, user, id) {
  if (!(await canAccess(env, user, 'interview', id, 'write'))) return { ok: false, error: 'not_found' };
  await db(env).prepare("UPDATE interviews SET summary = '' WHERE id = ?").bind(id).run();
  return { ok: true };
}

/**
 * Undo a delete: put the person's note back, only while it is deleted.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} id  The interview.
 * @param {{ summary?: unknown }} input  The note the screen was showing.
 * @returns {Promise<{ ok: true } | Failure>}
 */
export async function restoreSummary(env, user, id, input) {
  if (!(await canAccess(env, user, 'interview', id, 'write'))) return { ok: false, error: 'not_found' };
  const text = typeof input.summary === 'string' ? input.summary.trim() : '';
  if (!text || text.length > MAX_SUMMARY || detectSelfHarm(text) || detectPainful(text)) return { ok: false, error: 'bad_input' };
  await db(env).prepare("UPDATE interviews SET summary = ? WHERE id = ? AND summary = ''").bind(text, id).run();
  return { ok: true };
}

/**
 * The notes the next interview of this profile follows up on (never the interview itself, never a deleted note).
 * @param {Env} env  The Functions environment.
 * @param {string} profileId  The profile of an interview whose access was already proved.
 * @param {string} exceptId  The interview that is running.
 * @returns {Promise<string[]>}  Up to five notes, newest first (none while the column does not exist yet).
 */
export async function memoryFor(env, profileId, exceptId) {
  try {
    const { results } = await db(env).prepare(
      "SELECT summary FROM interviews WHERE profile_id = ? AND id != ? AND summary IS NOT NULL AND summary != '' ORDER BY created_at DESC, id LIMIT ?",
    ).bind(profileId, exceptId, MEMORY_LIMIT).all();
    return /** @type {{ summary: string }[]} */ (/** @type {unknown} */ (results ?? [])).map((r) => r.summary);
  } catch {
    return []; // migration 0008 not applied yet: the interview works on 0007 alone, just without notes
  }
}
