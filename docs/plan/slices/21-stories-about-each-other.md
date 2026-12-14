# Slice 21: Stories about each other

Issue: [#28](https://github.com/SamuelLClemens/time-capsule/issues/28).

**Build order:** built right after slice 20. The child's-story access test waits for slice 13, and the "person without an account" test waits for slice 22.

Read also: `docs/plan/product.md`, `docs/plan/data.md`, `docs/plan/security.md`, `docs/plan/legal.md`, `docs/plan/interviewing.md`, `docs/plan/editing.md`.

- **Goal:** people tell stories about each other and together, a family member can sit with a storyteller
  through an interview, and a story about someone reaches others only after that person says yes.
- **Files:** `migrations/0011_stories_together.sql` (`entry_people`, `entry_authors`, `approvals`,
  `questions`, `circle_entries`; `person_id` on `entries`, `media` and `interviews`; `interviews.mode` and
  `helper_profile_id`), `functions/api/approvals.js`, `functions/api/questions.js`,
  `functions/_lib/access.js`, `site/js/screens/approvals.js`, `site/js/screens/entry.js` (tag people, add a
  co-author), `site/js/screens/interview.js` (sit together), `functions/_prompts/interviewer.js` (family
  questions and sit together), `scripts/test_api.py`.
- **Decision first:** the consent wording, with the organization's legal contacts (`docs/plan/decisions.md`).
- **Done when:**
  - an entry tags the people it is about, and stays private to its writer until the writer shares it (Writer
    decides, L3); the tagged person, the parent for a child or the circle's keeper for someone who has died,
    can ask to have it removed;
  - a share covers one version: after a shared story changes, the circle sees the shared version until the
    writer shares the new one;
  - a removal request reaches the writer and the app handles it as the owner decides after counsel's answer;
  - two authors write one story, and each part shows its author;
  - a circle member sends a question with a photo, and it appears in the storyteller's next interview;
  - in a sit-together interview, the AI speaks to the storyteller by name, a typed hint from the helper
    steers the next question, and at the end the storyteller decides on the spot who may see the story,
    recorded as a share given in person;
  - the access tests cover every share and removal state, a child's story, a story about someone outside the circle,
    and a story told by a person without an account.
- **Verify:** `test_api.py` output; CDP screenshots; axe; VoiceOver on the approval screen.
