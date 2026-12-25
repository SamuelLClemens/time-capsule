# B4-SCREEN-AWAKE: the screen stays on while recording (owner, 2026-12-25)

The owner's words: "in be4now screen has to stay open and can't go to sleep if it is recording so that the
recording doesnt stop". Planned as the slice after B4-DRAFT-OWNER. Nothing is built.

## Done when
- While the mic listens (dictation and the hands-free interview), the screen does not sleep (Screen Wake Lock).
- The lock is taken again when the app returns to view, and released when the person stops.
- A phone that cannot do it is told so in plain words (every UI language).
- An interrupted recording (call, app switch, lock button) never loses the words already captured.
- Tried on a real phone. A headless test cannot show that a screen stays on.

## Notes
- Today "recording" means speech turned into text in the browser; no voice clip is stored.
- The wake lock does not stop a manual lock or an incoming call: the last point above covers those.
- Read also: `site/js/lib/voice.js`, `lib/listen.js`, `lib/voice-ui.js`, `plan/interviewing.md`.
- Phone support differs: verify against current browser documentation before building (not yet checked).
