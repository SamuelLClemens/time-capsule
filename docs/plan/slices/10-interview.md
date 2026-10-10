# Slice 10: Interview

Issue: [#17](https://github.com/SamuelLClemens/time-capsule/issues/17).

Read also: `docs/plan/product.md`, `docs/plan/architecture.md`, `docs/plan/languages.md`, `docs/plan/accessibility.md`.

- **Goal:** "Talk with me", a warm AI interview, one question at a time.
- **Files:** `functions/api/interview.js` (streaming), `functions/_prompts/interviewer.js`,
  `functions/_lib/quota.js`, `migrations/0005_interviews.sql`, `site/js/screens/interview.js`.
- **First:** load the claude-api skill (models, streaming, prompt caching).
- **Done when:**
  - a six-turn spoken or typed interview works in English and one other language;
  - questions are spoken with captions;
  - a reload resumes the interview;
  - a photo can start an interview;
  - the allowance message appears when the limit is exceeded;
  - no key appears anywhere in the client.
- **Verify:** CDP flow with a fake microphone; grep of the deployed files; allowance test.
