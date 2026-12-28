/**
 * The model client (slice 10). The key is read only here and only on the server. The client is injectable: tests pass
 * a mock to `takeTurn`, and with no key (or no AI_ENABLED switch) `getAiClient` returns null, so the endpoint answers
 * `ai_off` and no request leaves the server. The real call is written but stays off until the owner supplies a key.
 * Plain `fetch` is used because Pages Functions have no build step and no packages here (docs/plan/architecture.md).
 */

/** @typedef {import('./db.js').Env} Env */
/**
 * @typedef {Object} AiClient
 * @property {(request: { system: string, messages: { role: 'user' | 'assistant', content: string }[], maxTokens: number }) => Promise<string>} complete  Returns the model's text; throws on any failure; `billed` marks one after the provider answered.
 */

/**
 * @param {unknown} error  What a `complete` call threw.
 * @returns {boolean}  True when no answer was received (network failure or non-2xx), so the call may be given back.
 */
export function refundable(error) {
  return !(error instanceof Error && 'billed' in error);
}

/** Default model: the cheapest current one is plenty for one short question. The owner may change it (INTERVIEW_MODEL). */
export const DEFAULT_MODEL = 'claude-haiku-5-5';
const ENDPOINT = 'https://api.anthropic.com/v1/messages';

/**
 * @param {Env} env  The Functions environment.
 * @returns {AiClient | null}  The live client, or null while AI is off (no key, or AI_ENABLED is not "1").
 */
export function getAiClient(env) {
  const key = env.ANTHROPIC_API_KEY;
  if (env.AI_ENABLED !== '1' || !key) return null;
  const model = env.INTERVIEW_MODEL || DEFAULT_MODEL;
  return {
    async complete({ system, messages, maxTokens }) {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model, max_tokens: maxTokens, system, messages, thinking: { type: 'disabled' }, output_config: { effort: 'low' } }),
      });
      if (!res.ok) throw new Error(`model ${res.status}`);
      // From here the provider has answered, so the call was paid for whatever the answer holds.
      try {
        const body = /** @type {{ stop_reason?: string, content?: { type: string, text?: string }[] }} */ (await res.json());
        if (body.stop_reason === 'refusal') throw new Error('refusal');
        const block = (body.content || []).find((b) => b.type === 'text');
        if (!block || typeof block.text !== 'string') throw new Error('empty');
        return block.text;
      } catch (error) {
        throw Object.assign(error instanceof Error ? error : new Error('bad answer'), { billed: true });
      }
    },
  };
}
