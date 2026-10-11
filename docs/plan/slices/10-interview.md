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
