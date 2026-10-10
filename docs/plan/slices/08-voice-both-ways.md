# Slice 8: Voice both ways

Issue: [#15](https://github.com/SamuelLClemens/time-capsule/issues/15).

Read also: `docs/plan/product.md`, `docs/plan/architecture.md`, `docs/plan/accessibility.md`, `docs/plan/languages.md`.

- **Goal:** speak into any text box and hear any text read aloud.
- **Files:** `site/js/lib/voice.js`, `site/js/lib/speak.js`, `functions/api/transcribe.js`,
  `functions/api/media/`, `migrations/0004_media.sql`.
- **Decision:** the speech-to-text and read-aloud engines, by a listening test with you.
- **Done when:** you dictate an entry in English and one other language on a real phone; read-aloud plays
  in three languages; a clip survives a dropped connection and uploads later.
- **Verify:** headless Chrome with a fake-microphone WAV file; your phone test; R2 listing.
