/**
 * The interview's rules, all pure and deterministic (slice 10, docs/plan/interviewing.md). Nothing here calls a
 * model or the database, and the safety checks never depend on one: they run on the person's words before any
 * model call, and on the model's question before it is shown.
 *
 * The word lists are a first list, written to be careful rather than complete: they over-trigger on purpose (a
 * story about a relative's death gets a pause offer, never a probe). Native readers must review every language
 * before launch (owner desk). They hold no hotline numbers: where help is found is decision 9 (open).
 */

/** @typedef {'gentle' | 'lead' | 'deep'} Level */
/** @typedef {'followup' | 'topic'} Move */

export const LEVELS = ['gentle', 'lead', 'deep'];
export const TRIGGERS = ['none', 'photo', 'year', 'place', 'object', 'song'];
/** Longest answer accepted in one turn, in characters. */
export const MAX_ANSWER = 4000;
/** Longest trigger text, in characters. */
export const MAX_TRIGGER = 200;
/** Most follow-ups Deep asks about one memory before it moves on. */
export const DEEP_LIMIT = 6;
/** Number of fixed fallback questions (`ask.q1` to `ask.q10` on the screen). */
export const FALLBACKS = 10;

const HE = '[\\u05d0-\\u05ea]';
/** Hebrew has no spaces before a prefix letter, so a word may start with one of these one-letter prefixes. */
const heWord = (/** @type {string[]} */ words) => `(?<!${HE})[ושהבלמכ]?(?:${words.join('|')})(?!${HE})`;

/** Phrases that say the person may harm themselves. Any match stops the questions. */
const SELF_HARM = new RegExp([
  String.raw`\b(?:kill(?:ing)? myself|end(?:ing)? my (?:own )?life|take my own life|suicid\w*|want(?:ed)? to die|wish i (?:was|were) dead|hurt(?:ing)? myself|harm(?:ing)? myself|(?:don'?t|do not) want to (?:live|be alive)|better off without me)\b`,
  heWord(['להתאבד', 'אובדני[\\u05d0-\\u05ea]*', 'התאבדות', 'לסיים את החיים', 'לא רוצה לחיות', 'רוצה למות', 'לפגוע בעצמי']),
  String.raw`quitarme la vida|suicid\w*|quiero morir|hacerme da[ñn]o|me suicider|mettre fin [àa] mes jours|veux mourir|umbringen|suizid\w*|nicht mehr leben|sterben will|me matar|quero morrer`,
  'انتحر|أقتل نفسي|اقتل نفسي|أريد أن أموت|اريد ان اموت|покончить с собой|суицид|хочу умереть|自杀|自殺|不想活|想死|死にたい|आत्महत्या|मरना चाहता',
].join('|'), 'iu');

/** Words that mark a painful memory. Any match offers a pause and the topic is not followed up. */
const PAINFUL = new RegExp([
  String.raw`\b(?:die|died|dying|death|dead|passed away|funeral|grave|cancer|illness|disease|diagnos\w*|hospice|war|battle|bomb\w*|abus\w*|assault\w*|rape\w*|violen\w*|miscarriage|stillborn|trauma\w*|grief|grieving|mourning|divorce|suicid\w*)\b`,
  heWord(['מת', 'מתה', 'מתו', 'נפטר', 'נפטרה', 'מוות', 'הלוויה', 'סרטן', 'מחלה', 'מלחמה', 'התעללות', 'אלימות', 'אבל', 'שכול', 'גירושין', 'הפלה', 'טראומה']),
  String.raw`\b(?:muri[óo]|falleci\w*|funeral|c[áa]ncer|guerra|abuso|mort|d[ée]c[èe]s|guerre|abus|starb|krebs|krieg|missbrauch|morreu|c[âa]ncer)\b`,
  'توفي|مات|سرطان|حرب|اعتداء|умер|смерть|рак|война|насилие|去世|死亡|癌|战争|戦争|亡くなっ|मृत्यु|कैंसर|युद्ध',
].join('|'), 'iu');

/**
 * @param {string} text  Words the person said or typed.
 * @returns {boolean}  True when they may harm themselves. The caller stops asking questions.
 */
export function detectSelfHarm(text) {
  return SELF_HARM.test(String(text));
}

/**
 * @param {string} text  Words the person said or typed.
 * @returns {boolean}  True when the words touch a painful topic. The caller offers a pause and does not probe.
 */
export function detectPainful(text) {
  return PAINFUL.test(String(text));
}

/** Words that show an answer has feeling, people or reasons in it. */
const RICH_MARKER = /\b(?:because|felt|feel|why|remember\w*|loved?|afraid|proud|happy|sad|angry|scared|mother|father|mom|dad|sister|brother|friend|grand\w+)\b|לבי|הרגשתי|כי |אמא|אבא|סבתא|סבא|אחי|אחותי/iu;

/**
 * @param {string} answer  The person's answer.
 * @returns {number}  The number of words.
 */
export function wordCount(answer) {
  return (String(answer).match(/\S+/gu) || []).length;
}

/**
 * Is an answer rich enough that a follow-up is worth asking: people, details, feelings, why it mattered?
 * @param {string} answer  The person's answer.
 * @returns {boolean}
 */
export function isRich(answer) {
  const n = wordCount(answer);
  return n >= 30 || (n >= 12 && RICH_MARKER.test(answer));
}

/**
 * Decide what the next question is: a follow-up on this memory or a new topic. A pure function of the level, the
 * follow-ups already asked about this memory, the last answer and the person's override ("Ask me more" or "Next
 * question"), so the three levels can be compared on the same scripted answers without a model.
 * Gentle: at most one follow-up, then a new topic. Follow my lead: up to three while answers are rich, a new topic
 * after a short one. Deep: follow-ups until the memory feels complete, taken here as an answer of under three
 * words ("no", "that is all") or DEEP_LIMIT follow-ups.
 * @param {{ level: Level, followups: number, answer: string, override?: 'more' | 'next' | null }} input
 * @returns {Move}
 */
export function nextMove({ level, followups, answer, override = null }) {
  if (override === 'next') return 'topic';
  if (override === 'more') return 'followup';
  if (level === 'gentle') return followups < 1 ? 'followup' : 'topic';
  if (level === 'deep') return followups < DEEP_LIMIT && wordCount(answer) >= 3 ? 'followup' : 'topic';
  return followups < 3 && isRich(answer) ? 'followup' : 'topic';
}

/**
 * Check a question the model wrote before it is shown. It must be one short question, and it may not touch a painful
 * topic the person did not raise themselves, nor mention self-harm.
 * @param {string} text  The model's text.
 * @param {{ personRaisedPainful: boolean }} context  Whether any of the person's answers was painful.
 * @returns {string | null}  The cleaned question, or null when it must be replaced by a fixed one.
 */
export function checkQuestion(text, context) {
  const q = String(text || '').trim().replace(/^["“”']+|["“”']+$/g, '').trim();
  if (q.length < 4 || q.length > 240 || /[\r\n]/.test(q)) return null;
  if ((q.match(/[?？؟]/g) || []).length > 1) return null;
  if (detectSelfHarm(q)) return null;
  if (!context.personRaisedPainful && detectPainful(q)) return null;
  return q;
}

/**
 * @param {number} turnCount  How many questions were asked so far.
 * @returns {number}  The number 1 to FALLBACKS of the fixed question to use (shown from the screen's own words).
 */
export function fallbackNumber(turnCount) {
  return (Math.max(0, turnCount) % FALLBACKS) + 1;
}
