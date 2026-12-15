/**
 * The question of the day: one of ten prompts, chosen from the calendar day on this device (no account, no
 * network, nothing stored). The same question shows all day, in the language of the screen.
 */
export const QUESTIONS = 10;

/**
 * @param {Date} [now]  The moment to use; the clock by default.
 * @returns {number}  The number 1 to 10 of today's question.
 */
export function todaysQuestion(now = new Date()) {
  const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  return (day % QUESTIONS) + 1;
}

/**
 * @param {string | null} raw  A value from the address.
 * @returns {number | null}  The question number when it is a whole number from 1 to 10, else null.
 */
export function validQuestion(raw) {
  return raw && /^([1-9]|10)$/.test(raw) ? Number(raw) : null;
}
