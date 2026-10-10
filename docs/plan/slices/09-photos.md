# Slice 9: Photos

Issue: [#16](https://github.com/SamuelLClemens/time-capsule/issues/16).

Read also: `docs/plan/product.md`, `docs/plan/data.md`, `docs/plan/security.md`.

- **Goal:** add photos privately, with dates and optional places.
- **Files:** `site/js/lib/photos.js` (resize, EXIF read and strip), `site/js/screens/entry.js`,
  `functions/api/media/`.
- **Done when:** three phone photos appear on desktop with their dates; location is stored only after
  consent; a stored copy has no EXIF; a photo URL returns 401 signed out and 404 for another user.
- **Verify:** EXIF check of the stored copy; curl; CDP screenshots.
