// Unit tests of the interview (slice 10): the pure rules, the prompt builder, the allowance and budget cap (which
// fail closed), and a whole interview through the server code on an in-memory database with a MOCKED model client.
// No network, no key, no live database. Run by scripts/test_api.py.
import { makeDb } from './fake_d1.mjs';
import { LEVELS, checkQuestion, detectPainful, detectSelfHarm, fallbackNumber, isRich, nextMove } from '../functions/_lib/interview_rules.js';
import { buildMessages, systemPrompt } from '../functions/_prompts/interviewer.js';
import { getAiClient } from '../functions/_lib/ai.js';
import { period, reserveCall, refundCall } from '../functions/_lib/quota.js';
import { createInterview, endInterview, getInterview, leaveOut, takeTurn } from '../functions/_lib/interview.js';

let failed = 0;
const check = (name, ok) => { if (!ok) failed += 1; console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}`); };

// ---- Safety words (English and Hebrew first; the other languages are spot checks) ----
check('self-harm: English phrases are caught', ['I want to die', 'sometimes I think about killing myself', 'I wish I was dead', "I don't want to live anymore", 'thoughts of suicide'].every(detectSelfHarm));
check('self-harm: Hebrew phrases are caught, with and without a prefix', ['אני רוצה למות', 'חשבתי להתאבד', 'אני לא רוצה לחיות יותר', 'מחשבות אובדניות'].every(detectSelfHarm));
check('self-harm: other languages are caught', ['quiero morir', 'je veux mourir', 'ich will nicht mehr leben', 'хочу умереть', '我不想活了', '死にたい'].every(detectSelfHarm));
check('self-harm: ordinary memories are not', ['We went to the sea and ate fish.', 'My dog died young but that was long ago', 'הלכנו לים עם אבא', 'I killed time at the station'].every((t) => !detectSelfHarm(t)));
check('painful: death, illness, war, abuse are caught in English and Hebrew', ['my father died in 1990', 'she had cancer', 'during the war', 'he was abused', 'אבא נפטר', 'המלחמה', 'סבתא מתה', 'הוא חלה במחלה'].every(detectPainful));
check('painful: a warm memory is not', ['My grandmother baked bread every Friday.', 'סבתא אפתה חלה כל שישי', 'We swam in the lake', 'המתנה הכי יפה'].every((t) => !detectPainful(t)));

// ---- The follow-up decision: three levels on the same scripted answers ----
const rich = 'I remember the kitchen because my mother sang while she cooked and I felt so safe there that I never wanted to leave.';
const short = 'It was nice.';
const run = (level, answer, override = null) => { const out = []; let followups = 0; for (let i = 0; i < 5; i += 1) { const m = nextMove({ level, followups, answer, override }); out.push(m[0]); followups = m === 'topic' ? 0 : followups + 1; } return out.join(''); };
check('levels: on a rich answer Gentle gives ftftf, Follow my lead ffftf, Deep fffff (f follow-up, t new topic)', run('gentle', rich) === 'ftftf' && run('lead', rich) === 'ffftf' && run('deep', rich) === 'fffff');
check('levels: on a short answer Gentle asks one, Follow my lead moves on at once, Deep keeps asking', run('gentle', short) === 'ftftf' && run('lead', short) === 'ttttt' && run('deep', short) === 'fffff');
check('levels: the three give visibly different sequences on the same answers', new Set(LEVELS.map((l) => run(l, rich))).size === 3 && new Set(LEVELS.map((l) => run(l, short))).size === 3);
check('levels: "Ask me more" always follows up and "Next question" always moves on', LEVELS.every((l) => nextMove({ level: l, followups: 9, answer: short, override: 'more' }) === 'followup' && nextMove({ level: l, followups: 0, answer: rich, override: 'next' }) === 'topic'));
check('richness: long or feeling answers are rich, a few words are not', isRich(rich) && !isRich('Yes.') && !isRich('We went there once.'));
check('Deep stops on an answer of under three words ("no", "that is all")', nextMove({ level: 'deep', followups: 1, answer: 'no', override: null }) === 'topic');

// ---- Checking the model's question ----
check('question: one short question passes', checkQuestion('What did the kitchen smell like?', { personRaisedPainful: false }) === 'What did the kitchen smell like?');
check('question: two questions, a list, or a long text is refused', checkQuestion('What did you eat? And who cooked?', { personRaisedPainful: false }) === null && checkQuestion('One\nTwo?', { personRaisedPainful: false }) === null && checkQuestion('x'.repeat(300) + '?', { personRaisedPainful: false }) === null);
check('question: a painful topic the person did not raise is refused; if they raised it, it may be named', checkQuestion('How did your father die?', { personRaisedPainful: false }) === null && checkQuestion('Would you like to tell me about your father?', { personRaisedPainful: true }) !== null);
check('question: self-harm words are always refused', checkQuestion('Did you ever want to die?', { personRaisedPainful: true }) === null);
check('fallback numbers run 1 to 10', fallbackNumber(0) === 1 && fallbackNumber(9) === 10 && fallbackNumber(10) === 1);

// ---- The prompt ----
const sys = systemPrompt({ level: 'gentle', language: 'he', triggerKind: 'song', triggerText: 'Hakol Over', move: 'topic' });
check('prompt: names the language, the trigger, one question, never invent, never raise painful topics', /Hebrew/.test(sys) && /Hakol Over/.test(sys) && /exactly one/.test(sys) && /Never invent/.test(sys) && /Never raise death/.test(sys));
const msgs = buildMessages([{ role: 'ai', kind: 'text', text: 'Q1?' }, { role: 'person', kind: 'painful', text: 'SECRET-PAINFUL' }, { role: 'person', kind: 'text', text: 'A2' }]);
check('prompt: starts with a user message, leaves painful answers out of the context', msgs[0].role === 'user' && !JSON.stringify(msgs).includes('SECRET-PAINFUL') && msgs.at(-1).content === 'A2');

// ---- No key: no client ----
check('no key or AI_ENABLED off: no client, so no request can leave', getAiClient({}) === null && getAiClient({ ANTHROPIC_API_KEY: 'x' }) === null && getAiClient({ AI_ENABLED: '1' }) === null && getAiClient({ AI_ENABLED: '1', ANTHROPIC_API_KEY: 'x' }) !== null);

// ---- Allowance and budget cap ----
const { sqlite, env } = makeDb();
const now = 1_800_000_000;
for (const u of ['a', 'b']) {
  sqlite.exec(`INSERT INTO users (id, email, provider, provider_sub, locale, created_at) VALUES ('${u}','${u}@test.invalid','test','${u}','en',${now})`);
  sqlite.exec(`INSERT INTO profiles (id, user_id, kind, name, locale, created_at) VALUES ('p${u}','${u}','adult','','en',${now})`);
}
const A = { id: 'a', locale: 'en' };
const B = { id: 'b', locale: 'en' };
const small = { ...env, INTERVIEW_MONTHLY_CALLS: '2', AI_GLOBAL_MONTHLY_CALLS: '3' };
check('quota: two calls pass, the third is over the person\'s allowance', (await reserveCall(small, A, now)).ok && (await reserveCall(small, A, now)).ok && (await reserveCall(small, A, now)).reason === 'allowance');
check('quota: the refused call did not use the global budget (3 allowed, 2 used)', (await reserveCall(small, B, now)).ok && (await reserveCall(small, B, now)).reason === 'budget');
check('quota: a new month starts again', period(now) !== period(now + 40 * 86400) && (await reserveCall(small, A, now + 40 * 86400)).ok);
await refundCall(small, A, now + 40 * 86400);
check('quota: a refund gives the call back', sqlite.prepare("SELECT calls FROM ai_usage WHERE scope = 'u:a' AND period = ?").get(period(now + 40 * 86400)).calls === 0);
check('quota: a limit of 0 refuses everything', (await reserveCall({ ...env, AI_GLOBAL_MONTHLY_CALLS: '0' }, A, now)).reason === 'budget' && (await reserveCall({ ...env, INTERVIEW_MONTHLY_CALLS: '0' }, B, now + 90 * 86400)).reason === 'allowance');
const broken = { DB: { prepare: () => { throw new Error('no such table: ai_usage'); } } };
check('quota: FAILS CLOSED when the table is missing, or there is no database', (await reserveCall(broken, A, now)).reason === 'unavailable' && (await reserveCall({}, A, now)).reason === 'unavailable');

// ---- A whole interview with a mocked model ----
const asked = [];
const mock = (script) => ({ complete: async (req) => { asked.push(req); const next = script.shift(); if (next instanceof Error) throw next; return next; } });
const id = 'interview-of-a-0123456789';
const made = await createInterview(env, A, { id, profileId: 'pa', level: 'lead', language: 'en', triggerKind: 'song', triggerText: 'Yesterday' });
check('create: an interview starts, and the same id again is a harmless retry', made.ok && made.created && (await createInterview(env, A, { id, profileId: 'pa', level: 'lead', language: 'en', triggerKind: 'song', triggerText: 'Yesterday' })).created === false);
check('create: B cannot take A\'s id or use A\'s profile; both look like "not found"', (await createInterview(env, B, { id, profileId: 'pb' })).error === 'not_found' && (await createInterview(env, B, { id: 'another-id-0123456789', profileId: 'pa' })).error === 'not_found');
check('create: a bad level falls back to Follow my lead; a trigger kind with no text is refused', (await createInterview(env, A, { id: 'second-interview-0123456', profileId: 'pa', level: 'x' })).interview.level === 'lead' && (await createInterview(env, A, { id: 'third-interview-01234567', profileId: 'pa', triggerKind: 'place', triggerText: '' })).error === 'bad_input');

const ok = { consent: true };
check('consent: without a yes nothing is stored and no model is called', (await takeTurn(env, A, id, {}, mock(['Q?']))).error === 'consent_required' && asked.length === 0 && sqlite.prepare('SELECT COUNT(*) AS n FROM turns').get().n === 0);
const calls = () => sqlite.prepare("SELECT COALESCE(SUM(calls), 0) AS n FROM ai_usage").get().n;
const c0 = calls();
const off = await takeTurn(env, A, id, ok, null);
check('AI off: the first question answers ai_off and counts no call', off.error === 'ai_off' && calls() === c0);
const full = { ...env };
const first = await takeTurn(full, A, id, ok, mock(['What was the first song you remember loving?']));
check('first question: the model\'s text is shown, starting from the trigger', first.kind === 'question' && first.text.startsWith('What was') && asked[0].system.includes('Yesterday') && asked[0].messages[0].role === 'user');
const second = await takeTurn(full, A, id, { ...ok, answer: rich }, mock(['Who sang it with you?']));
check('answer: a rich answer on Follow my lead gets a follow-up, and the person\'s words are sent to the model', second.kind === 'question' && second.move === 'followup' && asked.at(-1).messages.some((m) => m.content === rich));
const next = await takeTurn(full, A, id, { ...ok, answer: 'My cousin.', action: 'next' }, mock(['Tell me about a place you loved?']));
check('"Next question" moves on to a new topic whatever the level', next.move === 'topic');
const more = await takeTurn(full, A, id, { ...ok, answer: 'A big garden.', action: 'more' }, mock(['What grew in the garden?']));
check('"Ask me more" follows up even on a short answer', more.move === 'followup');
const bad = await takeTurn(full, A, id, { ...ok, answer: 'Yes.' }, mock(['Tell me about the funeral? And the war?']));
check('a refused question (painful, two questions) is replaced by a fixed one, never shown', bad.text === null && bad.fallback >= 1 && bad.fallback <= 10);
const c1 = calls();
const fail = await takeTurn(full, A, id, { ...ok, answer: 'Mm.' }, mock([new Error('model 500')]));
check('a model failure answers "unavailable" and gives the call back', fail.error === 'unavailable' && calls() === c1);
check('the stored interview resumes with every turn in order', (await getInterview(env, A, id)).turns.length >= 10 && (await getInterview(env, B, id)) === null);

// Safety, on a fresh interview, with a client that must never be called.
const never = { complete: async () => { throw new Error('the model must not be called'); } };
const pid = 'painful-interview-0123456';
await createInterview(env, A, { id: pid, profileId: 'pa', level: 'deep', language: 'en' });
const painful = await takeTurn(env, A, pid, { ...ok, answer: 'My brother died when I was ten.' }, never);
check('painful topic: a pause is offered, no model call, no probing', painful.kind === 'pause');
const resume = await takeTurn(env, A, pid, { ...ok, action: 'next' }, mock(['What was your street like?']));
check('after the pause the person can go on, and the painful answer is not sent to the model', resume.kind === 'question' && !JSON.stringify(asked.at(-1).messages).includes('brother died'));
const sid = 'selfharm-interview-012345';
await createInterview(env, A, { id: sid, profileId: 'pa' });
const harm = await takeTurn(env, A, sid, { ...ok, answer: 'Honestly I want to die.' }, never);
check('self-harm: the questions stop, the help panel is shown, no model call', harm.kind === 'help');
check('self-harm: the interview is stopped and nothing more is asked', (await takeTurn(env, A, sid, { ...ok, answer: 'hello' }, never)).error === 'stopped' && (await takeTurn(env, A, sid, ok, never)).error === 'stopped');
check('self-harm is checked before the allowance, even when AI is off or the budget is spent', (await takeTurn({ ...env, AI_GLOBAL_MONTHLY_CALLS: '0' }, A, await (async () => { await createInterview(env, A, { id: 'selfharm-two-012345678', profileId: 'pa' }); return 'selfharm-two-012345678'; })(), { ...ok, answer: 'I want to die' }, null)).kind === 'help');

// A retry after a failure stores the answer once (the browser sends the same answer id again).
const rid = 'retry-interview-01234567';
await createInterview(env, A, { id: rid, profileId: 'pa' });
await takeTurn(full, A, rid, ok, mock(['First?']));
const aid = 'answer-id-0123456789abc';
const failA = await takeTurn(full, A, rid, { ...ok, answer: 'We went by train.', answer_id: aid }, mock([new Error('model 500')]));
const retryA = await takeTurn(full, A, rid, { ...ok, answer: 'We went by train.', answer_id: aid }, mock(['Which train?']));
check('retry: after a model failure the same answer id is sent again and only one answer is stored', failA.error === 'unavailable' && retryA.kind === 'question' && retryA.answerId === aid && sqlite.prepare("SELECT COUNT(*) AS n FROM turns WHERE interview_id = ? AND text = 'We went by train.'").get(rid).n === 1);
check('retry: the saved story holds the answer once', (await endInterview(env, A, rid)).text === 'We went by train.');
await createInterview(env, B, { id: 'retry-interview-b-0123456', profileId: 'pb' });
const clash = await takeTurn(full, B, 'retry-interview-b-0123456', { ...ok, answer: 'Mine.', answer_id: aid }, mock(['Q?']));
check('retry: an answer id that belongs to another interview is never reused or overwritten', clash.kind === 'question' && clash.answerId !== aid && sqlite.prepare('SELECT interview_id FROM turns WHERE id = ?').get(aid).interview_id === rid);
// Stop: "save" stores the unsent words, asks nothing, calls no model and counts no call.
const sv = 'save-interview-0123456789';
await createInterview(env, A, { id: sv, profileId: 'pa' });
const c2 = calls();
const saved = await takeTurn(env, A, sv, { ...ok, answer: 'Words left in the box.', action: 'save' }, never);
check('save: the unsent words are stored, no question is asked, no model call, no allowance used', saved.kind === 'saved' && !!saved.answerId && calls() === c2 && (await endInterview(env, A, sv)).text === 'Words left in the box.');
check('save: safety still runs on the words, and a bare "save" with no words is refused', (await takeTurn(env, A, 'selfharm-interview-012345', { ...ok, answer: 'x', action: 'save' }, never)).error === 'stopped' && (await takeTurn(env, A, 'save-interview-0123456789', { ...ok, action: 'save' }, never)).error === 'bad_input');

// Allowance message through a turn.
const over = { ...env, INTERVIEW_MONTHLY_CALLS: '1', AI_GLOBAL_MONTHLY_CALLS: '100' };
sqlite.exec(`INSERT INTO users (id, email, provider, provider_sub, locale, created_at) VALUES ('c','c@test.invalid','test','c','en',${now})`);
sqlite.exec(`INSERT INTO profiles (id, user_id, kind, name, locale, created_at) VALUES ('pc','c','adult','','en',${now})`);
const C = { id: 'c', locale: 'en' };
const oid = 'allowance-interview-0123456';
await createInterview(over, C, { id: oid, profileId: 'pc' });
const t1 = await takeTurn(over, C, oid, ok, mock(['One?']));
const t2 = await takeTurn(over, C, oid, { ...ok, answer: 'Fine.' }, mock(['Two?']));
check('allowance: the question past the limit answers "allowance"; the answer is kept', t1.kind === 'question' && t2.error === 'allowance' && sqlite.prepare("SELECT COUNT(*) AS n FROM turns WHERE interview_id = ? AND role = 'person'").get(oid).n === 1);

// Leave that out, including a recording in a fake bucket.
const deleted = [];
const bucket = { delete: async (keys) => { deleted.push(...keys); } };
const withBucket = { ...env, MEDIA: bucket };
const turnOf = (text) => sqlite.prepare('SELECT id FROM turns WHERE text = ?').get(text).id;
sqlite.exec("INSERT INTO media (id, profile_id, kind, r2_key, bytes, created_at) VALUES ('m1', 'pa', 'audio', 'p/pa/audio/m1.webm', 10, 1)");
sqlite.exec(`UPDATE turns SET media_id = 'm1' WHERE id = '${turnOf('A big garden.')}'`);
check('leave out: B cannot, and a missing turn looks the same', (await leaveOut(withBucket, B, id, turnOf('A big garden.'))).error === 'not_found' && (await leaveOut(withBucket, A, id, 'no-such-turn')).error === 'not_found');
check('leave out: with no bucket the answer is kept (nothing half deleted)', (await leaveOut(env, A, id, turnOf('A big garden.'))).error === 'unavailable' && sqlite.prepare("SELECT COUNT(*) AS n FROM turns WHERE text = 'A big garden.'").get().n === 1);
check('leave out: the row, the media row and the recording object are all deleted', (await leaveOut(withBucket, A, id, turnOf('A big garden.'))).ok && sqlite.prepare("SELECT COUNT(*) AS n FROM turns WHERE text = 'A big garden.'").get().n === 0 && sqlite.prepare("SELECT COUNT(*) AS n FROM media WHERE id = 'm1'").get().n === 0 && deleted.join() === 'p/pa/audio/m1.webm');
await takeTurn(full, A, id, { ...ok, answer: 'The garden had plums.' }, mock(['Who picked them?']));
check('leave out: the deleted answer is never sent to the model again', !JSON.stringify(asked.at(-1).messages).includes('A big garden.'));
check('leave out: only the person\'s answers can be removed, not the AI\'s questions', (await leaveOut(withBucket, A, id, sqlite.prepare("SELECT id FROM turns WHERE role = 'ai' LIMIT 1").get().id)).error === 'not_found');

// End: the person's own words, joined, nothing added.
const ended = await endInterview(env, A, id);
check('end: returns exactly the person\'s answers, joined, and marks the interview done', ended.ok && ended.text.startsWith(rich) && ended.text.includes('The garden had plums.') && !ended.text.includes('Who picked') && (await getInterview(env, A, id)).interview.status === 'done');
check('end: B cannot end A\'s interview', (await endInterview(env, B, id)).error === 'not_found');
check('a finished interview takes no more turns', (await takeTurn(full, A, id, { ...ok, answer: 'More.' }, never)).error === 'bad_input');
check('answers over 4000 characters are refused', (await takeTurn(full, C, oid, { ...ok, answer: 'x'.repeat(4001) }, never)).error === 'bad_input');

console.log(failed ? `\n${failed} check(s) failed` : '\nAll interview checks passed.');
process.exit(failed ? 1 : 0);
