# Slice 11: Story writer and editing

Issue: [#18](https://github.com/SamuelLClemens/time-capsule/issues/18).

Read also: `docs/plan/editing.md`, `docs/plan/interviewing.md`, `docs/plan/product.md`, `docs/plan/keepsakes.md`, `docs/plan/languages.md`.

- **Goal:** entries and interviews become a story in the person's own words, which the person changes by
  typing, by telling the AI, or by confirming its questions.
- **Files:** `functions/api/write.js`, `functions/api/edit.js` (changes on request),
  `functions/api/suggestions.js`, `functions/_prompts/writer.js`, `functions/_prompts/editor.js`,
  `migrations/0006_suggestions.sql` (`suggestions`, and `interviews.summary`), `site/js/screens/story.js`.
- **Done when:**
  - the example interview becomes a story that keeps the person's phrases, and a short draft appears after
    the first few answers;
  - "it was 1963" and "my brother came too", spoken and typed, change only those parts; the changes are
    highlighted and can be kept or undone;
  - after a story is written, the AI lists points to confirm one at a time (a date that differs from
    another story, a name spelled two ways, a missing detail), and nothing changes without a yes;
  - every change is a version that can be restored, and the original transcript is unchanged;
  - after each interview a short summary is saved; the person can read and delete it, and the next
    interview follows up on it;
  - read-aloud plays the story.
- **Verify:** phrase-retention count on the example; a diff showing that a change on request touched only
  the part asked for; a test that no question to confirm cites a story the person cannot read; CDP
  screenshots; axe.
- **Size:** if this slice runs long, ship the writer first (`Refs #18`), then the changes on request, the
  questions to confirm and the summaries (`Closes #18`).

## Split decided 2026-12-16
- **PR 1 (`Refs #18`), this one:** the writer ("Write it as a story" from a saved story, and a short draft from an
  interview after three answers), changes on request with the highlighted comparison and Keep or Undo, versions, and
  read-aloud of every proposal. The whole migration (`0008_suggestions.sql`: table `suggestions`, column
  `interviews.summary`) ships here so PR 2 needs none; nothing in PR 1 writes to either.
- **PR 2 (`Closes #18`):** the questions to confirm one at a time (`functions/api/suggestions.js`) and the interview
  summaries the person can read and delete, which the next interview follows up on.

## Built in PR 1 (2026-12-16, without the live key)
- Migration is `0008` (0006 and 0007 were taken). Tested on scratch databases only; never applied live.
- Reused from slice 10, not copied: `getAiClient` (null while AI is off), `reserveCall` and `refundCall`, consent on every
  call, `detectSelfHarm` (runs on the person's words before any model call; the screen shows the same help panel).
- Server: `functions/_lib/story_rules.js` (pure: no invented number, year or capitalised name, phrase retention, find and
  replace applied only when the text occurs exactly once), `diff.js` (word comparison), `story.js`, prompts
  `functions/_prompts/writer.js` and `editor.js`, endpoints `api/write.js`, `api/edit.js`, `api/entries/[id]/keep.js`.
  Nothing the model returns is saved: the answer is a proposal, and Keep (the person's yes) saves a new version labelled
  `ai_draft` or `ai_change`, refused when the story moved on since the proposal. The original transcript (`turns`) and
  version 1 are never written to. The editor returns find and replace pairs, so every other character stays identical.
- Browser: `screens/story-ai.js` on the story screen (`entry.js`), "Show a draft so far" in `interview.js` (pauses the interview so
  the voice cannot reach the microphone), `css/entries.css` (added words bold and underlined, removed words crossed out).
- Tests: `scripts/test_story.mjs` (mocked model; on `scripts/fixtures/example_interview.json` the draft keeps 97 of 100 of
  the person's three-word phrases; "it was 1963" marks only the year; "my brother came too" adds only that sentence and the
  rest is byte-identical), `test_ids.mjs` (foreign ids), `screens/story_ai_flow.py` (48 checks at 375 px, axe, Hebrew).
- The writer's prompts and checks were never run against a real model: the live key and a real-model rehearsal of the
  example are on the owner desk (I11-1, I11-2).
