# Slice 9: Photos

Issue: [#16](https://github.com/SamuelLClemens/time-capsule/issues/16).

Read also: `docs/plan/product.md`, `docs/plan/data.md`, `docs/plan/security.md`.

- **Goal:** add photos privately, with dates and optional places.
- **Files:** `site/js/lib/photos.js` (resize, EXIF read and strip), `site/js/screens/entry.js`,
  `functions/api/media/`.
- **Done when:** three phone photos appear on desktop with their dates; location is stored only after
  consent; a stored copy has no EXIF; a photo URL returns 401 signed out and 404 for another user.
- **Verify:** EXIF check of the stored copy; curl; CDP screenshots.

## Status
- **9a, server (2026-12-15):** migration `0006_media.sql`; `canAccess` kind `media`; `functions/api/media/` (upload, list,
  read, delete); `_lib/media.js` refuses any JPEG that carries EXIF, XMP, IPTC, ICC or a comment (a segment walk, so a
  crafted upload cannot bypass the browser); photos are erased with the account, with delete for good, and by the 30-day
  purge job (the purge Worker now also binds R2). Tests: `scripts/test_media.mjs`, `media_tests` in `scripts/test_api.py`.
- **9b, browser (2026-12-16):** `site/js/lib/photos.js` (hand-written EXIF reader for both byte orders, date and place read
  from the original; re-encode through a canvas with the orientation applied; `stripJpeg` then removes any APP1 to APP15
  and comment segment a browser adds, so the copy always passes the server check), `site/js/screens/entry-photos.js`
  (Add photos after the first save, thumbnails with dates and alt text, Remove, a place box that is off by default and
  absent for a child profile), `photos.*` strings in en and he, `api.js` calls. Tests: `scripts/test_photos_exif.mjs`
  (21 checks, run from `test_api.py`) and `scripts/screens/photo_flow.py` (16 checks in a real browser at 375 px, CI step
  "Photo flow"). "Three phone photos appear on desktop with their dates" needs a real phone: UNKNOWN until then.
- **Open, not built:** Undo for a removed photo (the server erases at once; the accessibility floor prefers undo), photos
  shown on the timeline, an offline upload queue (slice 18; today a failed upload says so and asks to choose it again),
  other languages' strings (the i18n guard compares en and he only today).

