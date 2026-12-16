# Slice 10: Interview

Issue: [#17](https://github.com/SamuelLClemens/time-capsule/issues/17).

Read also: `docs/plan/interviewing.md`, `docs/plan/product.md`, `docs/plan/architecture.md`, `docs/plan/languages.md`, `docs/plan/accessibility.md`.

- **Goal:** "Talk with me", a warm AI interview that asks one question at a time, hands-free or typed,
  follows the person's lead and never presses.
- **Files:** `functions/api/interview.js` (streaming), `functions/_prompts/interviewer.js`,
  `functions/_lib/quota.js`, `migrations/0005_interviews.sql` (`interviews`, `turns`, and the profile's
  interview level and pause), `site/js/screens/interview.js`, `site/js/lib/listen.js` (pause detection on
  the device), `site/js/screens/settings.js`.
- **First:** load the claude-api skill (models, streaming, prompt caching).
- **Decision:** the help list shown when someone may harm themselves (decision 9 in
  `docs/plan/decisions.md`).
- **Done when:**
  - a six-turn spoken interview runs hands-free in English and one other language, with every question
    spoken and captioned;
  - silence never ends an answer: after a long pause the AI asks whether there is more, keeps listening if
    the person goes on, and moves on only on their word or Done; the pause is adjustable;
  - talking and typing mix within one interview;
  - Gentle, Follow my lead and Deep give visibly different follow-ups on the same scripted answers, and
    "Ask me more" and "Next question" work;
  - an interview starts from a photo, a year, a place, an object or a named song;
  - "leave that out" deletes that answer, its D1 row and its R2 object;
  - a painful topic in the test script gets a pause offer and no probing, and a statement of self-harm
    stops the questions and shows the help list;
  - a reload resumes the interview, and the allowance message appears when the limit is exceeded;
  - no key appears anywhere in the client.
- **Verify:** CDP flow with a fake microphone, including a long silence; a real phone with the speaker on,
  to check that the AI's own voice never lands in the transcript; the scripted answers for the levels and
  the safety cases; the R2 listing after "leave that out"; grep of the deployed files; allowance test;
  VoiceOver on the interview screen.
- **Size:** if this slice runs long, ship it as two PRs: the hands-free flow first (`Refs #17`), then the
  levels, triggers and safety cases (`Closes #17`).

## Built 2026-12-16 (without the live key)
- Migration is `0007_interviews.sql` (0005 and 0006 were taken): `interviews`, `turns` (with `media_id` for the later
  recording), `ai_usage`. Applied to scratch databases only. Level and waiting time are device preferences on the
  start panel (no `settings.js`); the waiting time can also be changed during the interview.
- Server: `functions/_lib/interview_rules.js` (pure: safety words, painful words, `nextMove` by level, `checkQuestion`),
  `functions/_prompts/interviewer.js`, `functions/_lib/ai.js` (injectable client; null with no key or no
  `AI_ENABLED=1`), `functions/_lib/quota.js` (allowance and budget cap, fail closed), `functions/_lib/interview.js`,
  `functions/api/interviews/`. Order of a turn: consent, store answer, safety, then allowance, then model, then check
  the question. Self-harm or a painful word never reaches the model.
- Browser: `screens/interview.js`, `interview-panels.js`, `lib/listen.js` (pause watcher, spoken commands), `css/interview.css`.
- Tests: `scripts/test_interview.mjs` (rules, levels on scripted answers, quota, mocked model, leave out),
  `test_ids.mjs` (foreign ids), `screens/interview_flow.py` (73 checks at 375 px: consent first, echo, silence, retry stores once, Stop keeps unsent words, reload keeps them, axe on three states, Hebrew hands-free).
- Not done, needs the owner (owner desk I10-1 to I10-8): the live model call and a real six-turn spoken interview in two
  languages, the R2 object listing after "leave that out" (no recording exists yet, the code path is tested with a fake
  bucket), a real-phone check that the AI's voice never lands in the transcript, VoiceOver, decision 9 (the help list),
  starting from an uploaded photo (the person describes it in words today).
