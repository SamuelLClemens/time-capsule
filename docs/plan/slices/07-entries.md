# Slice 7: Entries

Issue: [#14](https://github.com/SamuelLClemens/time-capsule/issues/14).

Read also: `docs/plan/product.md`, `docs/plan/data.md`, `docs/plan/accessibility.md`.

- **Goal:** write, date, edit and delete entries; see them on a Today timeline.
- **Files:** `migrations/0003_entries.sql`, `functions/api/entries/`, `functions/api/collections/`,
  `site/js/screens/home.js`, `entry.js`, `timeline.js`, `site/js/lib/api.js`, `site/js/lib/store.js`.
- **Done when:** an entry written on a phone appears on desktop; edit and delete (with undo) work; a
  default "My story" collection exists.
- **Verify:** CDP flows; ownership tests extended; axe.
