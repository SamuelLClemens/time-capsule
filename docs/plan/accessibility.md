# Accessibility commitments (hard requirement)

- WCAG 2.2 AAA wherever it applies: text contrast 7:1, large bold text 4.5:1, graphics 3:1.
- Tap targets 64px or more; no time limits; no gesture-only or drag-only actions; undo instead of
  confirm dialogs; consistent help on every screen.
- Text size adjustable to 200% without breaking layout (all sizes in rem).
- A mic on every text box and a speaker on every text; captions for every spoken question; plain, short
  words in every language.
- Silence never ends an answer. In the hands-free interview, the AI asks whether there is more after a long
  pause, and moves on only when the person says so or taps Done; the pause before it asks is adjustable.
- Passwordless sign-in, with no puzzles or memory tests.
- Every slice runs axe-core in headless Chrome on its screens at 375px and 1280px: zero serious or
  critical issues. axe-core is vendored under `tools/`, pinned and never shipped.
- VoiceOver walkthroughs in slices 4, 10 and 21.
