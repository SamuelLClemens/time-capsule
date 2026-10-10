# Slice 21: Stories about each other

Issue: [#28](https://github.com/SamuelLClemens/time-capsule/issues/28).

Read also: `docs/plan/product.md`, `docs/plan/data.md`, `docs/plan/security.md`, `docs/plan/legal.md`.

- **Goal:** people tell stories about each other and together, and a story about someone reaches others
  only after that person says yes.
- **Files:** `migrations/0010_stories_together.sql` (`entry_people`, `entry_authors`, `approvals`,
  `questions`, `circle_entries`), `functions/api/approvals.js`, `functions/api/questions.js`,
  `functions/_lib/access.js`, `site/js/screens/approvals.js`, `site/js/screens/entry.js` (tag people, add a
  co-author), `functions/_prompts/interview.js` (family questions inside the interview), `scripts/test_api.py`.
- **Decision first:** the consent wording, with the organization's legal contacts (`docs/plan/decisions.md`).
- **Done when:**
  - an entry tags the people it is about, and an entry about someone else stays private to its author until
    that person approves it; the parent approves for a child, and the circle's keeper for someone who has
    died;
  - withdrawing approval makes the story private again at once;
  - two authors write one story, and each part shows its author;
  - a circle member sends a question with a photo, and it appears in the storyteller's next interview;
  - the access tests cover every approval state, a child's story and a story about someone outside the
    circle.
- **Verify:** `test_api.py` output; CDP screenshots; axe; VoiceOver on the approval screen.
