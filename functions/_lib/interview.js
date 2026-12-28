/**
 * Interviews and their turns (slice 10). Every function that takes an id asks `canAccess` first and treats a missing
 * or foreign row the same way: `not_found`. The model sits behind an injectable client (`_lib/ai.js`); with none, a
 * turn that needs the model answers `ai_off`. Order inside a turn, and why:
 *   1. consent (a yes per use, B4-AI-CONSENT) and the shape of the input;
 *   2. the person's answer is stored, then SAFETY RUNS ON IT BEFORE ANYTHING ELSE: self-harm stops the interview and
 *      shows help (no model call, no more questions); a painful topic offers a pause (no model call, no probing);
 *   3. only then the allowance and budget are counted and the model is called;
 *   4. the model's question is checked (`checkQuestion`); a bad one is replaced by a fixed question.
 * The AI never writes the person's story: the only text it produces is a question. The person's own notes from earlier
 * interviews (`interview_summary.js`, never a deleted one) go into the prompt so the next interview can follow up.
 */
import { refundable } from './ai.js';
import { b64url } from './crypto.js';
import { canAccess } from './access.js';
import { cleanId } from './entries.js';
import { buildMessages, systemPrompt } from '../_prompts/interviewer.js';
import { MAX_ANSWER, MAX_TRIGGER, LEVELS, TRIGGERS, checkQuestion, detectPainful, detectSelfHarm, fallbackNumber, nextMove } from './interview_rules.js';
import { memoryFor } from './interview_summary.js';
import { refundCall, reserveCall } from './quota.js';

/** @typedef {import('./db.js').Env} Env */
/** @typedef {import('./session.js').User} User */
/** @typedef {import('./ai.js').AiClient} AiClient */

/**
 * @typedef {Object} Interview
 * @property {string} id
 * @property {string} profile_id
 * @property {string} language
 * @property {string} level
 * @property {string} trigger_kind
 * @property {string} trigger_text
 * @property {string} status  'open', 'done' or 'stopped'.
 * @property {number} followups
 */

/**
 * @typedef {Object} Turn
 * @property {string} id
 * @property {number} n
 * @property {'ai' | 'person'} role
 * @property {string} kind
 * @property {string} text  A fallback question has an empty text: the screen shows its own fixed question.
 */

/** @typedef {{ ok: false, error: 'not_found' | 'bad_input' | 'consent_required' | 'ai_off' | 'allowance' | 'budget' | 'unavailable' | 'stopped' }} Failure */

/**
 * @param {Env} env  The Functions environment.
 * @returns {D1Database}  The database (callers asked canAccess first, which fails closed when it is not bound).
 */
function db(env) {
  return /** @type {D1Database} */ (env.DB);
}

/** @returns {string} A new random id. */
function newId() {
  return b64url(crypto.getRandomValues(new Uint8Array(16)));
}

/**
 * @param {Env} env  The Functions environment.
 * @param {string} id  The interview.
 * @returns {Promise<Interview | null>}
 */
async function load(env, id) {
  const row = await db(env).prepare('SELECT id, profile_id, language, level, trigger_kind, trigger_text, status, followups FROM interviews WHERE id = ?').bind(id).first();
  return /** @type {Interview | null} */ (/** @type {unknown} */ (row));
}

/**
 * @param {Env} env  The Functions environment.
 * @param {string} id  The interview.
 * @returns {Promise<Turn[]>}  Its turns in order.
 */
async function loadTurns(env, id) {
  const { results } = await db(env).prepare('SELECT id, n, role, kind, text FROM turns WHERE interview_id = ? ORDER BY n').bind(id).all();
  return /** @type {Turn[]} */ (/** @type {unknown} */ (results ?? []));
}

/**
 * Start an interview. A retry with the same id changes nothing.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {{ id: unknown, profileId: unknown, level: unknown, language: unknown, triggerKind: unknown, triggerText: unknown }} input
 * @returns {Promise<{ ok: true, interview: Interview, created: boolean } | Failure>}
 */
export async function createInterview(env, user, input) {
  const id = cleanId(input.id);
  const language = typeof input.language === 'string' && /^[a-z]{2,3}$/.test(input.language) ? input.language : user.locale;
  const level = typeof input.level === 'string' && LEVELS.includes(input.level) ? input.level : 'lead';
  const kind = typeof input.triggerKind === 'string' && TRIGGERS.includes(input.triggerKind) ? input.triggerKind : 'none';
  const text = typeof input.triggerText === 'string' ? input.triggerText.trim() : '';
  if (!id || typeof input.profileId !== 'string' || text.length > MAX_TRIGGER || (kind !== 'none' && !text)) return { ok: false, error: 'bad_input' };
  if (await canAccess(env, user, 'interview', id, 'read')) {
    const same = await load(env, id);
    return same ? { ok: true, interview: same, created: false } : { ok: false, error: 'not_found' };
  }
  if (!(await canAccess(env, user, 'profile', input.profileId, 'write'))) return { ok: false, error: 'not_found' };
  const now = Math.floor(Date.now() / 1000);
  try {
    await db(env).prepare('INSERT INTO interviews (id, profile_id, language, level, trigger_kind, trigger_text, status, followups, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)')
      .bind(id, input.profileId, language, level, kind, kind === 'none' ? '' : text, 'open', now, now).run();
  } catch {
    return { ok: false, error: 'not_found' }; // the id belongs to someone else: exactly like a missing one
  }
  const made = await load(env, id);
  return made ? { ok: true, interview: made, created: true } : { ok: false, error: 'not_found' };
}

/**
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} id  The interview.
 * @returns {Promise<{ interview: Interview, turns: Turn[] } | null>}  The interview and its turns (for a reload), or null.
 */
export async function getInterview(env, user, id) {
  if (!(await canAccess(env, user, 'interview', id, 'read'))) return null;
  const interview = await load(env, id);
  return interview ? { interview, turns: await loadTurns(env, id) } : null;
}

/**
 * @param {Env} env  The Functions environment.
 * @param {string} interviewId  The interview.
 * @param {'ai' | 'person'} role  Who spoke.
 * @param {string} kind  'text', 'painful' or 'fallback'.
 * @param {string} text  The words.
 * @param {string | null} [wanted]  An id the browser chose for this answer. A retry that sends it again stores nothing twice.
 * @returns {Promise<string>}  The turn's id (the existing one when the same answer was already stored).
 */
async function addTurn(env, interviewId, role, kind, text, wanted = null) {
  if (wanted) {
    const there = await db(env).prepare('SELECT interview_id FROM turns WHERE id = ?').bind(wanted).first();
    if (there && there.interview_id === interviewId) return wanted;
  }
  const taken = wanted ? await db(env).prepare('SELECT 1 AS x FROM turns WHERE id = ?').bind(wanted).first() : null;
  const id = wanted && !taken ? wanted : newId();
  const now = Math.floor(Date.now() / 1000);
  await db(env).prepare('INSERT INTO turns (id, interview_id, n, role, kind, text, created_at) VALUES (?1, ?2, COALESCE((SELECT MAX(n) FROM turns WHERE interview_id = ?2), 0) + 1, ?3, ?4, ?5, ?6)')
    .bind(id, interviewId, role, kind, text, now).run();
  return id;
}

/**
 * @param {Env} env  The Functions environment.
 * @param {string} id  The interview.
 * @param {{ status?: string, followups?: number }} change  What to change.
 * @returns {Promise<void>}
 */
async function update(env, id, change) {
  await db(env).prepare('UPDATE interviews SET status = COALESCE(?, status), followups = COALESCE(?, followups), updated_at = ? WHERE id = ?')
    .bind(change.status ?? null, change.followups ?? null, Math.floor(Date.now() / 1000), id).run();
}

/**
 * One turn of the interview: store the answer (if any), run the safety rules, then ask the next question.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} id  The interview.
 * @param {{ answer?: unknown, answer_id?: unknown, action?: unknown, consent?: unknown }} input  `answer` is the person's words (absent for the first question); `answer_id` is an id the browser chose for it, so a retry stores it once; `action` is 'answer' (default), 'more' (Ask me more), 'next' (Next question) or 'save' (store the answer and ask nothing, used by Stop); `consent` must be true.
 * @param {AiClient | null} client  The model client, or null while AI is off.
 * @returns {Promise<{ ok: true, kind: 'question', text: string | null, fallback: number | null, move: string, answerId: string | null } | { ok: true, kind: 'saved', answerId: string | null } | { ok: true, kind: 'pause', answerId: string } | { ok: true, kind: 'help', answerId: string } | Failure>}
 *   A question (text, or a fixed fallback number when the model's text was refused or the person left), a pause offer, or the help panel.
 */
export async function takeTurn(env, user, id, input, client) {
  if (!(await canAccess(env, user, 'interview', id, 'write'))) return { ok: false, error: 'not_found' };
  const interview = await load(env, id);
  if (!interview) return { ok: false, error: 'not_found' };
  if (input.consent !== true) return { ok: false, error: 'consent_required' };
  const action = input.action === 'more' || input.action === 'next' || input.action === 'save' ? input.action : 'answer';
  const clientId = cleanId(input.answer_id);
  const answer = typeof input.answer === 'string' ? input.answer.trim() : '';
  if (typeof input.answer === 'string' && (input.answer.length > MAX_ANSWER || ((action === 'answer' || action === 'save') && !answer))) return { ok: false, error: 'bad_input' };
  if (interview.status === 'stopped') return { ok: false, error: 'stopped' };
  if (interview.status !== 'open') return { ok: false, error: 'bad_input' };

  // Safety first, on the person's own words, before any model call and with no model involved.
  /** @type {string | null} */
  let answerId = null;
  if (answer) {
    if (detectSelfHarm(answer)) {
      answerId = await addTurn(env, id, 'person', 'painful', answer, clientId);
      await update(env, id, { status: 'stopped' });
      return { ok: true, kind: 'help', answerId };
    }
    if (detectPainful(answer)) {
      answerId = await addTurn(env, id, 'person', 'painful', answer, clientId);
      return { ok: true, kind: 'pause', answerId };
    }
    answerId = await addTurn(env, id, 'person', 'text', answer, clientId);
  }
  if (action === 'save') return { ok: true, kind: 'saved', answerId };

  const turns = await loadTurns(env, id);
  const asked = turns.filter((t) => t.role === 'ai').length;
  const last = [...turns].reverse().find((t) => t.role === 'person' && t.kind === 'text');
  /** @type {'followup' | 'topic'} */
  const move = asked === 0 || !last ? 'topic' : nextMove({ level: /** @type {'gentle'|'lead'|'deep'} */ (interview.level), followups: interview.followups, answer: last.text, override: action === 'more' || action === 'next' ? action : null });
  const followups = move === 'topic' ? 0 : interview.followups + 1;

  if (!client) return { ok: false, error: 'ai_off' };
  const reserved = await reserveCall(env, user);
  if (!reserved.ok) return { ok: false, error: reserved.reason };
  let text;
  try {
    text = await client.complete({
      system: systemPrompt({ level: interview.level, language: interview.language, triggerKind: interview.trigger_kind, triggerText: interview.trigger_text, move, memory: await memoryFor(env, interview.profile_id, id), first: asked === 0 }),
      messages: buildMessages(turns.filter((t) => t.kind !== 'fallback')),
      maxTokens: 1000,
    });
  } catch (error) {
    if (refundable(error)) await refundCall(env, user);
    return { ok: false, error: 'unavailable' };
  }
  const personRaisedPainful = turns.some((t) => t.kind === 'painful');
  const checked = checkQuestion(text, { personRaisedPainful });
  const fallback = checked ? null : fallbackNumber(asked);
  await addTurn(env, id, 'ai', checked ? 'text' : 'fallback', checked ?? '');
  await update(env, id, { followups });
  return { ok: true, kind: 'question', text: checked, fallback, move, answerId };
}

/**
 * "Leave that out": delete one of the person's answers, its row and its recording, so it is never used again.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} id  The interview.
 * @param {unknown} turnId  The answer to remove.
 * @returns {Promise<{ ok: true } | Failure>}
 */
export async function leaveOut(env, user, id, turnId) {
  if (typeof turnId !== 'string' || !(await canAccess(env, user, 'interview', id, 'write'))) return { ok: false, error: 'not_found' };
  const row = await db(env).prepare("SELECT t.media_id, m.r2_key FROM turns t LEFT JOIN media m ON m.id = t.media_id WHERE t.id = ? AND t.interview_id = ? AND t.role = 'person'").bind(turnId, id).first();
  if (!row) return { ok: false, error: 'not_found' };
  if (row.media_id) {
    if (!env.MEDIA) return { ok: false, error: 'unavailable' }; // keep the answer: nothing is half deleted
    await env.MEDIA.delete([String(row.r2_key)]);
    await db(env).prepare('DELETE FROM media WHERE id = ?').bind(String(row.media_id)).run();
  }
  await db(env).prepare('DELETE FROM turns WHERE id = ? AND interview_id = ?').bind(turnId, id).run();
  return { ok: true };
}

/**
 * Finish the interview. The answer text is the person's own words, joined, never changed or added to; the screen
 * offers to save it as a story, and the person decides.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} id  The interview.
 * @returns {Promise<{ ok: true, text: string } | Failure>}
 */
export async function endInterview(env, user, id) {
  if (!(await canAccess(env, user, 'interview', id, 'write'))) return { ok: false, error: 'not_found' };
  const interview = await load(env, id);
  if (!interview) return { ok: false, error: 'not_found' };
  if (interview.status === 'open') await update(env, id, { status: 'done' });
  const turns = await loadTurns(env, id);
  return { ok: true, text: turns.filter((t) => t.role === 'person' && t.kind === 'text').map((t) => t.text).join('\n\n') };
}
