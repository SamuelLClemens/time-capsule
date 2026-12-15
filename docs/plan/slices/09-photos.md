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
- **9b, browser (open):** `site/js/lib/photos.js` (EXIF date and place read before the re-encode, orientation kept, strip by
  canvas), the entry screen, strings, 375 px proof. "Three phone photos appear on desktop with their dates" needs a real
  phone: UNKNOWN until then.

