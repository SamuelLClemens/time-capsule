/**
 * The story writer and changes on request (slice 11, docs/plan/editing.md). Reuses slice 10's pieces and does not copy
 * them: the injectable model client (`_lib/ai.js`, null while AI is off), the allowance and budget cap (`_lib/quota.js`),
 * the consent rule (a yes per use) and the safety words (`_lib/interview_rules.js`). Order of every call:
 *   1. access (`canAccess`), then consent and the shape of the input;
 *   2. safety on the person's own words, before any model call: self-harm shows help and nothing is sent;
 *   3. AI off answers `ai_off`; then the allowance and budget are counted; then the model is called (no answer from the
 *      provider gives the call back);
 *   4. the answer is checked (`story_rules.js`): an invented fact, a lost phrase or a change that cannot be placed
 *      exactly is refused, and the person sees a plain message instead.
 * Nothing here saves a story. The answer is a PROPOSAL with a highlighted comparison; the person's Keep saves it as a
 * new version (`keepChange`), and Undo is simply not keeping it. The original transcript (`turns`, and version 1) is never
 * written to.
 */
import { canAccess } from './access.js';
import { refundable } from './ai.js';
import { wordDiff } from './diff.js';
import { getEntry, MAX_TEXT, updateEntry } from './entries.js';
import { detectSelfHarm } from './interview_rules.js';
import { refundCall, reserveCall } from './quota.js';
import { MAX_REQUEST, MIN_DRAFT_ANSWERS, applyChanges, checkDraft, parseEdit } from './story_rules.js';
import { editorMessages, editorPrompt } from '../_prompts/editor.js';
import { writerMessages, writerPrompt } from '../_prompts/writer.js';

/** @typedef {import('./db.js').Env} Env */
/** @typedef {import('./session.js').User} User */
/** @typedef {import('./ai.js').AiClient} AiClient */
/** @typedef {import('./diff.js').Segment} Segment */
/** @typedef {{ ok: false, error: 'not_found' | 'bad_input' | 'consent_required' | 'ai_off' | 'allowance' | 'budget' | 'unavailable' | 'too_short' | 'stale' }} Failure */
/** @typedef {{ ok: true, kind: 'proposal', text: string, segments: Segment[], base: number } | { ok: true, kind: 'ask', question: string } | { ok: true, kind: 'help' } | { ok: true, kind: 'declined' }} Proposal */

/**
 * @param {Env} env  The Functions environment.
 * @returns {D1Database}  The database (callers asked canAccess first).
 */
function db(env) {
  return /** @type {D1Database} */ (env.DB);
}

/**
 * @param {Env} env  The Functions environment.
 * @param {string} entryId  The story.
 * @returns {Promise<number>}  Its newest version number (0 when none).
 */
export async function newestVersion(env, entryId) {
  const row = await db(env).prepare('SELECT MAX(n) AS n FROM entry_versions WHERE entry_id = ?').bind(entryId).first();
  return Number(row?.n ?? 0);
}

/**
 * The person's own words of a finished or running interview: the same text `endInterview` returns, so an answer marked
 * painful is never used.
 * @param {Env} env  The Functions environment.
 * @param {string} interviewId  The interview (access already checked).
 * @returns {Promise<string[]>}  The answers in order.
 */
export async function answersOf(env, interviewId) {
  const { results } = await db(env).prepare("SELECT text FROM turns WHERE interview_id = ? AND role = 'person' AND kind = 'text' ORDER BY n").bind(interviewId).all();
  return /** @type {{ text: string }[]} */ (/** @type {unknown} */ (results ?? [])).map((r) => r.text);
}

/**
 * Count one model call, run it, give it back when the provider did not answer.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {AiClient | null} client  The client, or null while AI is off.
 * @param {{ system: string, messages: { role: 'user' | 'assistant', content: string }[], maxTokens: number }} request  The request.
 * @returns {Promise<{ ok: true, text: string } | Failure>}
 */
export async function ask(env, user, client, request) {
  if (!client) return { ok: false, error: 'ai_off' };
  const reserved = await reserveCall(env, user);
  if (!reserved.ok) return { ok: false, error: reserved.reason };
  try {
    return { ok: true, text: await client.complete(request) };
  } catch (error) {
    if (refundable(error)) await refundCall(env, user);
    return { ok: false, error: 'unavailable' };
  }
}

/**
 * Write a story from the person's answers. The source is an entry (its current text) or an interview (its answers, a
 * short draft once there are a few).
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {{ entry_id?: unknown, interview_id?: unknown, consent?: unknown }} input  One of the two ids; `consent` must be true.
 * @param {AiClient | null} client  The model client, or null while AI is off.
 * @returns {Promise<Proposal | Failure>}
 */
export async function writeStory(env, user, input, client) {
  const entryId = typeof input.entry_id === 'string' ? input.entry_id : null;
  const interviewId = typeof input.interview_id === 'string' ? input.interview_id : null;
  if (!entryId === !interviewId) return { ok: false, error: 'bad_input' };
  let source = '';
  let language = user.locale;
  let base = 0;
  if (entryId) {
    const entry = await getEntry(env, user, entryId);
    if (!entry || !(await canAccess(env, user, 'entry', entryId, 'write'))) return { ok: false, error: 'not_found' };
    source = entry.text;
    language = entry.language;
    base = await newestVersion(env, entryId);
  } else {
    if (!(await canAccess(env, user, 'interview', String(interviewId), 'write'))) return { ok: false, error: 'not_found' };
    const answers = await answersOf(env, String(interviewId));
    if (answers.length < MIN_DRAFT_ANSWERS) return { ok: false, error: 'too_short' };
    source = answers.join('\n\n');
    const row = await db(env).prepare('SELECT language FROM interviews WHERE id = ?').bind(String(interviewId)).first();
    language = String(row?.language ?? language);
  }
  if (input.consent !== true) return { ok: false, error: 'consent_required' };
  if (!source.trim() || source.length > MAX_TEXT) return { ok: false, error: 'bad_input' };
  if (detectSelfHarm(source)) return { ok: true, kind: 'help' };
  const got = await ask(env, user, client, { system: writerPrompt({ language, draft: Boolean(interviewId) }), messages: writerMessages(source), maxTokens: 4000 });
  if (!got.ok) return got;
  const checked = checkDraft(source, got.text);
  if (!checked.ok) return { ok: true, kind: 'declined' };
  const text = got.text.trim();
  return { ok: true, kind: 'proposal', text, segments: wordDiff(source, text), base };
}

/**
 * A change the person asked for, typed or spoken: "it was 1963", "my brother came too", "make it shorter".
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {{ entry_id?: unknown, request?: unknown, consent?: unknown }} input  The story and the request; `consent` must be true.
 * @param {AiClient | null} client  The model client, or null while AI is off.
 * @returns {Promise<Proposal | Failure>}  A proposal whose comparison shows only the changed part, a question back, help, or a refusal.
 */
export async function editStory(env, user, input, client) {
  if (typeof input.entry_id !== 'string') return { ok: false, error: 'bad_input' };
  const entry = await getEntry(env, user, input.entry_id);
  if (!entry || !(await canAccess(env, user, 'entry', input.entry_id, 'write'))) return { ok: false, error: 'not_found' };
  if (input.consent !== true) return { ok: false, error: 'consent_required' };
  const request = typeof input.request === 'string' ? input.request.trim() : '';
  if (!request || request.length > MAX_REQUEST) return { ok: false, error: 'bad_input' };
  if (detectSelfHarm(request) || detectSelfHarm(entry.text)) return { ok: true, kind: 'help' };
  const base = await newestVersion(env, entry.id);
  const got = await ask(env, user, client, { system: editorPrompt(), messages: editorMessages(entry.text, request), maxTokens: 2000 });
  if (!got.ok) return got;
  const edit = parseEdit(got.text);
  if (!edit) return { ok: true, kind: 'declined' };
  if ('ask' in edit) return { ok: true, kind: 'ask', question: edit.ask };
  const applied = applyChanges(entry.text, edit.changes, request);
  if (!applied.ok) return { ok: true, kind: 'declined' };
  return { ok: true, kind: 'proposal', text: applied.text, segments: wordDiff(entry.text, applied.text), base };
}

/**
 * Keep a proposal: the story becomes the proposed text as a NEW version (nothing is overwritten). The person's yes is
 * the call itself. Refused when the story changed since the proposal was made.
 * @param {Env} env  The Functions environment.
 * @param {User} user  The signed-in user.
 * @param {string} id  The story.
 * @param {{ text?: unknown, made_by?: unknown, base?: unknown }} input  The proposed text, 'ai_draft' or 'ai_change', and the version it was made from.
 * @returns {Promise<{ ok: true, entry: import('./entries.js').Entry } | Failure>}
 */
export async function keepChange(env, user, id, input) {
  if (!(await canAccess(env, user, 'entry', id, 'write'))) return { ok: false, error: 'not_found' };
  const madeBy = input.made_by === 'ai_draft' || input.made_by === 'ai_change' ? input.made_by : null;
  if (!madeBy || typeof input.text !== 'string' || !input.text.trim() || input.text.length > MAX_TEXT || !Number.isInteger(input.base)) return { ok: false, error: 'bad_input' };
  if (!(await getEntry(env, user, id))) return { ok: false, error: 'not_found' };
  if ((await newestVersion(env, id)) !== input.base) return { ok: false, error: 'stale' };
  const result = await updateEntry(env, user, id, { text: input.text }, madeBy);
  return result.ok ? { ok: true, entry: result.entry } : { ok: false, error: 'not_found' };
}
