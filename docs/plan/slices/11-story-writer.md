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
