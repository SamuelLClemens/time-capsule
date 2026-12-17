# Slice 12: Collections and trips

Issue: [#19](https://github.com/SamuelLClemens/time-capsule/issues/19).

Read also: `docs/plan/product.md`, `docs/plan/data.md`, `docs/plan/security.md`.

- **Goal:** organise entries into collections and record a trip as it happens.
- **Files:** `site/js/screens/collections.js`, `collection.js`, `trip.js`, `site/js/lib/geo.js`,
  `site/js/vendor/` (map library, pinned), and a self-hosted basemap.
- **Done when:** the trip's "Now" button adds a photo or note with time and place; the map shows five
  points at 375 and 1280; with location off, no coordinates are stored.
- **Verify:** CDP geolocation override; database query; screenshots.

## Status (2026-12-17)
- **Part 1 built** (no migration): `POST /api/collections` (trip, journal, custom), `GET /api/entries?collection=ID`, notes accept
  opt-in `lat`, `lng`, `place` and `noted_at`; screens `collections.js` and `trip.js`; `lib/geo.js` (one fresh reading after a tap,
  never a watch; the choice "Keep my place" is off by default and is removed at sign-out); `lib/tripmap.js` (plain SVG plot, north up,
  no tiles, no new host). Tests: `trip_tests` in `test_api.py` (database query proves no coordinates when off) and
  `scripts/screens/trip_flow.py` (CDP geolocation override, 375 and 1280 px, Hebrew).
- **Part 2 open:** a generic `collection.js` view for other collection types, a place name (needs a geocoder: a licence and 3 sources),
  a photo as a trip note (reuse `entry-photos.js`), and a real basemap (owner decision 2 in `docs/HANDOFF.md`).
