# Handoff: 2026-12-17 (be4now, audit B4-AUDIT-1217)

## Shipped
- Docs only: `AUDIT-2026-12-17.md` (16 scores, 4.8 of 10, ten ranked fixes), 19 shots, three slices at the top of `PLAN.md`.
- Before it, 2026-12-16: PRs 130 to 135 (slice 11 part 2, a1, a9, a9b, a13 code part).

## Found, live now
- **The desktop Home is broken from 768 px up** since PR 132 (title one letter per line, "Tell a story" below the screen). B4-DESKTOP-FIX.
- **"Tell another story" does nothing after a device-only save, and the next save replaces the first story.** B4-TWO-STORIES.
- Run `live_check.py` with `/usr/bin/python3`. A loaded Mac makes the browser suites stall or fail: wait for the load to drop.

## Not done / known issues
- **F4 (backlog, keep):** desktop 1440 layout is a 910 px framed column; header tools mid-row; a two-column story and timeline is the fix. Larger design task.
- Not live: migrations 0003 to 0008, the purge Worker, provider removal, the AI key (owner desk). Live schema 0002.
- Control room order still open: a3 slice 12, a10 photo Undo and timeline, a4 slice 17, a5 slice 19 code, a6 slice 23, a8 slice 18 retry, a7 slice 16 draft files, a12 B4-BACKUP-BUILD code, a11 B4-M1 cleanup last.
- a13 owner part: continuity statement, privacy texts (Omer Hanegbi or Omri Siri), VoiceOver walkthrough.

## Open decisions (need the owner)
1. One live-database yes per migration 0003 to 0008 and the purge Worker | recommended: yes after counsel reads the 30-day text.
2. Slice 12 map: no map library or basemap is vendored. | recommended: part 1 draws the trip points as a plain SVG plot (no tiles, no new host); a real basemap needs a licence and 3 sources.
3. AI key and model; new name from five (recommended TellBeacon); Auth0 Management keys.

## Next session prompt
> Model: Sonnet. Effort: medium. Open in: /Users/zim/Claude Code/time-capsule (never the parent).
> Read CLAUDE.md, docs/HANDOFF.md and the "Audit of 2026-12-17" part of docs/PLAN.md. Build B4-DESKTOP-FIX only: `site/css/app.css`
> (`.foot__textsize` at line 159, the 48em grid at line 182). Tried in a browser only: `.foot { min-inline-size: 0; max-inline-size: 26rem }`
> gives a 408 x 48 px title. Put the new guard in its own file or function (`scripts/screens/run.py` is being edited by slice 12).
> Done when: the criterion in PLAN.md holds on the real screen and live. Then B4-TWO-STORIES and B4-CLEAR-ERRORS, after slice 12 has
> merged (same files; prove with `git merge-tree`). Out of scope: live database or R2 writes, deleting any branch or worktree, any rename.
> Slice 12 part 1 is being built in another session (master 3); the control-room order above (a10, a4, a5, a6, a8, a7, a12, a11) continues
> after these three, one PR each; report the PR number and merge commit to control room 2 (`local_c0b7bb5f-b7e7-492b-a2bb-cb2c9840aeda`).
> If that session has stopped, slice 12 part 1 is: `POST /api/collections` (title, type; owned profile only), entries filter by collection,
> `screens/collections.js`, `collection.js`, `trip.js`, `lib/geo.js` (watch only after a tap or when already granted); no migration; with
> location off no coordinates are stored (prove with a database query); English and Hebrew, added to `run.py` and axe.
