# B4-SCREEN-AWAKE: the screen stays on while recording (owner, 2026-12-25)

The owner's words: "in be4now screen has to stay open and can't go to sleep if it is recording so that the
recording doesnt stop". Planned as the slice after B4-DRAFT-OWNER.

**Status (2026-12-25): built and shipped; the real-phone trial is open, so the slice is not done.**
Code: `site/js/lib/wake.js`, `lib/voice.js`, `lib/voice-ui.js`, `screens/interview.js`. Proof:
`scripts/test_voice.mjs` (run by `test_api.py`) and `scripts/screens/voice_flow.py`.

## Real-phone trial (owner)
1. Tap Speak, talk, and leave the phone untouched past its auto-lock time: the screen stays on.
2. While talking, press the lock button, then unlock: the words are there and listening resumes.
3. The same with a switch to another app and back, and with an incoming call.
4. Say whether listening resumed without a tap, and whether a warning line about the screen showed.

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
- Support, checked 2026-12-25: [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API),
  [caniuse](https://caniuse.com/wake-lock), [WebKit bug 254545](https://bugs.webkit.org/show_bug.cgi?id=254545):
  iOS Safari from 16.4; an iOS Home Screen app before 18.4 accepts the request and still sleeps.
