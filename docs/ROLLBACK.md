# Rollback: put the last good version back (B4-ROLLBACK)

Written 2026-12-15. For a release that is live and wrong. Five steps, in this order. Nothing here was run live:
the steps come from the sources below and from this repository's own guards. Legal or consent questions go to
Omer Hanegbi or Omri Siri, never here.

## The five steps
1. **Stop the bleeding in words.** Write one line in the owner desk file: what is wrong, since which time (UTC),
   which release. Do not delete anything. Do not touch the database yet.
2. **Find the last good release.** GitHub: the last merged pull request before the bad one (`git log --oneline origin/main`).
   Cloudflare: Workers and Pages, project `time-capsule`, Deployments. Pick the newest PRODUCTION deployment that
   was good. Preview deployments cannot be a target.
3. **Roll the site back.** On that deployment choose **Rollback to this deployment** (the list menu or the
   deployment page) and confirm. The production site changes at once, pages and `functions/` together. Nothing is
   rebuilt and no GitHub run is spent.
4. **Check it on the real screen.** Run `python3 scripts/live_check.py www.be4now.com` (read only, sandbox off),
   then open the site at 375 px. The version line must show the old release. `/api/health` must answer HTTP 200 with
   `"ok": true` (live_check tests the 200). `curl -I` works too (HEAD answers the same status, no body).
5. **Fix forward on a branch.** `git revert` the bad pull request on a new branch, pass every guard locally, one
   push, merge on green. Production then holds the fix as a normal deployment and the rollback is retired.

## What a rollback does to phones
- A rolled-back site serves the older `sw.js`. Its version differs from the newer one, so a phone treats it as an
  update: it installs in the background and waits, and "Update ready" shows on Home. Nothing reloads by itself,
  so unsent words are never lost (`docs/update-delivery.md`).
- A phone that already took the bad release gets the old files by the same path. Drafts in `localStorage` and the
  offline queue are additive, so older code reads them.

## What a rollback does NOT touch
- **The database.** Code and database roll back separately. Every migration only adds tables (guard
  `migrations-safe`), so older code runs on a newer schema. Do not restore the database to undo code.
- **Variables and secrets.** They stay as they are; a wrong value is corrected in the dashboard and redeployed.
- **Files in R2.** They have no copy of their own (`docs/backup-plan.md`).

## Offline worker kill switch
If a release of the offline worker misbehaves on devices, set `site/sw-kill.json` to `{ "off": true }` and deploy. On
the next open each device removes the worker and its shell caches (`be4now-shell-*`) and reloads from the network.
Drafts, the media cache and queued photos are never touched. Set it back to `false` and deploy to switch it on again.

## Only if data was damaged (separate, needs the owner's yes)
Time Travel restores the database to a minute in the last 7 days (Workers Free) or 30 days (Workers Paid). It
overwrites the live data and returns a bookmark that can undo the restore. It is a live database command, so it
needs the owner's written yes in that session, for that one restore (`CLAUDE.md`, live database rule). Pick the
minute before the damage, write the minute and the bookmark in the owner desk file, and check row counts after.

## Sources (Cloudflare documentation, read 2026-12-15)
- Pages rollbacks: https://developers.cloudflare.com/pages/configuration/rollbacks/
- Pages rollback API: https://developers.cloudflare.com/api/pages/deployments/methods/rollback/
- Announcement: https://blog.cloudflare.com/rollbacks-and-api-access-for-pages/
- D1 Time Travel: https://developers.cloudflare.com/d1/reference/time-travel/

Not verified: whether the Cloudflare account is on Workers Free or Paid (the Time Travel window), and the exact
button wording in the account's current dashboard. A drill on a preview-safe change is recommended before launch.
