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
- **Words first:** the trip's box keeps its words on the device as they are typed, until Now has stored the note; the time is the moment of
  the tap. Long trips are read page by page. `trip_flow.py` covers a reload while typing, a slow place, a server that is down and 130 notes.
- **Not live yet:** a trip needs migrations 0003 to 0008 on the live database (owner's yes, one per migration).
- **Known limits:** opening a trip needs a connection (the offline shell is slice 18; a trip that is already open keeps working); a kept
  place leaves a saved note only when the note is deleted; notes added to the plot are numbered, not named.
- **Part 2 open:** remove the place from one note; a generic `collection.js` view for other collection types, a place name (needs a geocoder: a licence and 3 sources),
  a photo as a trip note (reuse `entry-photos.js`), and a real basemap (owner decision 2 in `docs/HANDOFF.md`).
