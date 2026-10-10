# Slice 4: Design system and accessibility base

Issue: [#11](https://github.com/SamuelLClemens/time-capsule/issues/11).

Read also: `docs/plan/design.md`, `docs/plan/accessibility.md`, `docs/plan/languages.md`, `docs/plan/guards.md`.

- **Goal:** the chosen look as reusable tokens and components, with accessibility measured.
- **Files:** `site/css/tokens.css`, `site/css/components.css`, `site/js/lib/ui.js`,
  `site/js/lib/textsize.js`, `site/js/screens/gallery.js` (development only), the contrast guard in
  `scripts/check.py`, `tools/axe/` (pinned), `tools/a11y.py`. The components are the emblem, stripe arc,
  frame, stars, card, field with a mic slot, speaker button and record states.
- **Done when:** every component renders at 375 and 1280, day and night, at 100% and 200% text size
  without overlap; the contrast guard passes; axe shows zero serious or critical issues; VoiceOver reads
  every component sensibly.
- **Verify:** CDP screenshots, contrast numbers, axe summary, VoiceOver notes.
