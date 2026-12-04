# Slice 18: Offline and install

Issue: [#25](https://github.com/SamuelLClemens/time-capsule/issues/25).

Read also: `docs/plan/architecture.md`, `docs/plan/security.md`.

- **Goal:** the app installs to a phone's home screen, and entries, clips and photos can be captured
  without a connection.
- **Files:** `site/sw.js`, `site/manifest.webmanifest`, `site/icons/`, `scripts/build-manifest.py`,
  `site/js/lib/store.js` (queue).
- **Done when:** the app installs on a phone home screen; offline, the shell loads and an entry with a
  photo and a clip queues, then syncs on reconnect; a deploy does not delete cached media.
- **Verify:** CDP offline emulation; manifest guard; cache names listed.

**Status:** shell part built on `feat/offline-shell` (2026-12-04): `site/sw.js`, `scripts/build-manifest.py` (derived version, stamped into the worker), the `manifest` guard, a version line on Home, an update check on return. Measured at 375px with CDP offline emulation: the shell loads offline, 22 files cached, one `be4now-shell-<version>` cache. Open: the capture queue and the `be4now-media` cache arrive with slices 7 to 9; a real phone install test is an owner step.
