# Slice 18: Offline and install

Read also: `docs/plan/architecture.md`, `docs/plan/security.md`.

- **Files:** `site/sw.js`, `site/manifest.webmanifest`, `site/icons/`, `scripts/build-manifest.py`,
  `site/js/lib/store.js` (queue).
- **Done when:** the app installs on a phone home screen; offline, the shell loads and an entry with a
  photo and a clip queues, then syncs on reconnect; a deploy does not delete cached media.
- **Verify:** CDP offline emulation; manifest guard; cache names listed.
