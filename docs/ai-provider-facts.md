# AI provider and region: what the code does (B4-D5)

This note states only what can be read from the repository. It is not legal advice and it does not change any
consent text. The wording of the consent screen is the owner's decision (see the options in the owner desk).

## Provable from the code (read 2026-12-20)
- Provider: Anthropic. `functions/_lib/ai.js` posts to `https://api.anthropic.com/v1/messages` and nowhere else.
- Model: `claude-haiku-5-5` unless the variable `INTERVIEW_MODEL` overrides it (`DEFAULT_MODEL` in `ai.js`).
- Region: the code names none. It uses the provider's single global endpoint and sets no region or data-location
  option in the request. Where the provider processes a request is therefore decided by the provider, not by this repo.
- Caller: only server code (Pages Functions). The browser never calls the provider (`connect-src 'self'` in `site/_headers`).
- Off by default: `getAiClient` returns null unless the secret `ANTHROPIC_API_KEY` is set and the variable
  `AI_ENABLED` is `1`. With either missing, no request leaves the server and the interview answers `ai_off`.
- What is sent: the system rules, the turns of the open interview and, for the summary, the person's answers.
  A deleted note (empty summary) is never sent again (`migrations/0008_suggestions.sql`).
- Where our own code runs: Cloudflare Pages Functions, no placement setting in `wrangler.toml`, so the edge
  location nearest the visitor serves each request. The D1 and R2 location is set when the owner created them and is
  not recorded in the repository: UNKNOWN from the code.

## Not provable from the code (needs the owner or the vendor's own terms)
- The processing region at the provider and its retention terms for the account in use.
- The D1 and R2 region chosen in the Cloudflare dashboard.

## Dictation is a separate path
The browser's own speech recognition may send audio to the browser maker's service (`voice.privacy` in `en.json`).
Typed-only mode (B4-D5, `voice.typedOnly*`) stops this device from starting dictation. The app stores no voice clip.

## Current consent text (unchanged)
`interview.consentBody` says answers are sent "to an AI service" and does not name the provider or a region.
