# Update delivery and data safety (B4-UPD1)

Owner rule, 2026-12-11: "make sure that all the sites and updates are updating sites that already on someones phone and
they can never lose any data or anything on their phone". Slice B4-UPD1, PR 109.

## How an update reaches a phone
- `site/sw.js` precaches the shell under `be4now-shell-<version>` (plus `/asset-manifest.json`, so the version line names the
  files the page is running). A new worker installs in the background and then WAITS: there is no `skipWaiting` at install.
- When the person returns to the app, `offline.js` calls `reg.update()`. A finished install shows "Update ready" on Home.
  A tap sends `skip-waiting` to the worker; the page reloads once, on the `controllerchange` that tap caused.
- If the person never taps, the waiting worker takes over when the app is fully closed. Nothing reloads by itself:
  `git grep -n "location.reload" site/js` finds only the tap handler in `offline.js`; `git grep -n skipWaiting site` finds only the
  message handler in `sw.js`. Before this slice the worker called `skipWaiting` at install and `clients.claim()` took over an open page
  (files of two releases in one session); that was the one place a worker could take over unasked, and it is removed.
- Activation deletes only caches that start with `be4now-shell-`. Media will live in `be4now-media`, which a deploy never deletes.

## Saved data
- Drafts are written to `localStorage` on every change (`tc.drafts`, `tc.schema`), additive migrations in `store.js`.
- At the first save on a phone the store asks the browser once for `navigator.storage.persist()` (marker `tc.persistAsked`,
  a device setting that stays after sign-out). No support, a refusal or an error is ignored without a message.
- Migrations on the server: `scripts/guards/migrations_safe.py` (run by `scripts/check.py`) fails on DROP TABLE, DROP COLUMN,
  DELETE FROM, TRUNCATE or RENAME unless the statement has `-- destructive-ok: <reason>`. A table rebuild that drops a column
  goes through DROP TABLE, so it is caught. The four existing migrations hold none (`ALLOWED` in the guard is empty).
  Not caught: an INSERT ... SELECT that leaves a column out, or UPDATE that blanks a column; review those by hand.

## What each test proves
| Test | Proves |
|---|---|
| `scripts/screens/update_test.py` (CI job `screens`, 375 px) | Release A open with unsent words, B published, return check: B noticed; no reload; text, draft and A's files kept; after save and tap the page shows B; localStorage and IndexedDB from before are intact; only B's cache is left |
| same file, `PAST_ADDRESSES` | Every start address and manifest location ever shipped still answers with the current app (local server) |
| `scripts/test_migrations_safe.py` (CI) | The destructive-migration guard passes a clean file, fails each destructive statement, passes a marked one, passes the real migrations |
| `scripts/check.py` guard `manifest` | Any shipped change in `site/` comes with a new release (`scripts/build-manifest.py`) |

## Start addresses ever shipped (git history, 2026-12-11)
- `/`: `start_url` and `scope` of the manifest since PR 64 (ff5a4ae); no manifest existed before it, so a Home Screen shortcut opened `/`.
- `/manifest.webmanifest`: linked from `index.html` since PR 64, never moved. `/sw.js`: scope `/` since PR 69 (0051ba9), never moved.
- `/index.html`: the same document under its file name (Pages redirects it to `/`).
- Hosts: `www.be4now.com` (production), the bare `be4now.com` (redirects to www, `live_check.py` checks it) and the Pages preview
  address. Hosts cannot be tested on a local server. No path or domain move shows in the history, so no redirect was added.

## Known residual
A person who reloads (pull to refresh) while a new release waits gets the new `index.html` (network first) with the old worker
serving the old files from its cache, until they tap "Update ready" or close the app. The files keep the same names and the
page never fetches half of a release, but a release that changes a file name could show a mismatch for that visit.

## Only a real phone can prove
Real eviction pressure on `persist()`, an installed Home Screen copy updating over a real connection, and iOS closing the app.
Owner step: "be4now update on a real phone", in the newest `reports/owner-desk-*.md`.
