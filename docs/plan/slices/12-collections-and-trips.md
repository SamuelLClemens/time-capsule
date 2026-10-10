# Slice 12: Collections and trips

Issue: [#19](https://github.com/SamuelLClemens/time-capsule/issues/19).

Read also: `docs/plan/product.md`, `docs/plan/data.md`, `docs/plan/security.md`.

- **Goal:** organise entries into collections and record a trip as it happens.
- **Files:** `site/js/screens/collections.js`, `collection.js`, `trip.js`, `site/js/lib/geo.js`,
  `site/js/vendor/` (map library, pinned), and a self-hosted basemap.
- **Done when:** the trip's "Now" button adds a photo or note with time and place; the map shows five
  points at 375 and 1280; with location off, no coordinates are stored.
- **Verify:** CDP geolocation override; database query; screenshots.
