# Slice 23: Feels like home

Issue: [#30](https://github.com/SamuelLClemens/time-capsule/issues/30).

Can move to after launch.

Read also: `docs/plan/design.md`, `docs/plan/accessibility.md`.

- **Goal:** the poster look adapts to each person's stories without moving the layout or the controls, and
  without breaking contrast.
- **Files:** `site/js/lib/theme.js`, `functions/api/theme.js`, `functions/_prompts/theme.js`.
- **Done when:** two test profiles with different stories get different, contrast-valid poster
  variations; "classic poster" restores the default in one tap; layout and controls do not move.
- **Verify:** contrast numbers; screenshots; computed-style digest of positions.
