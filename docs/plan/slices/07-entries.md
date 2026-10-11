# Slice 7: Entries

Issue: [#14](https://github.com/SamuelLClemens/time-capsule/issues/14).

Read also: `docs/plan/product.md`, `docs/plan/data.md`, `docs/plan/editing.md`, `docs/plan/accessibility.md`.

- **Goal:** write, date, edit and delete entries, with every version kept; see them on a Today timeline.
- **Files:** `migrations/0003_entries.sql` (`collections`, `entries`, `entry_versions`; `entries.profile_id`
  without NOT NULL, as `docs/plan/data.md` explains), `functions/api/entries/`, `functions/api/collections/`,
  `site/js/screens/home.js`, `entry.js`, `timeline.js`, `site/js/lib/api.js`, `site/js/lib/store.js`.
- **Done when:** an entry written on a phone appears on desktop; edit and delete (with undo) work; every save
  makes a version, and restoring an old version works; a default "My story" collection exists.
- **Verify:** CDP flows; ownership tests extended, versions included; axe.
