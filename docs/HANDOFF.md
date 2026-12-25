# Handoff: 2026-12-17 (be4now, B4-AUDIT-1217, B4-DESKTOP-FIX, slice 12 part 1, B4-TWO-STORIES)

## 2026-12-25 (project manager)
- The owner's decisions of 2026-12-25 are in `plan/decisions.md`; the order is in `plan/sign-in-and-saving.md`.
- Found by reading, not run: a device draft has no owner and uploads to whoever signs in next (first slice).
- The year-only date fix is written only in the main checkout's uncommitted `plan/ideas.md`. Keep that file.

## Shipped
- **B4-TWO-STORIES**: after a save on this device only, "Tell another story" now opens an empty page and the first story stays. A saved
  story never comes back into a new page (`saved` on the draft). Also fixed: words added after a waiting story was uploaded in the background
  were dropped on the next Save (`upload()` in `store.js` now sends them as a change). Proof: `scripts/screens/story_flow.py`.
- **B4-TWO-STORIES** is live: PR 139, version `de84205a389f`, live check 13 of 13, `live_check.py` 24 of 24.
- **Slice 12 part 1** (trips, places, collections): begun by master 3, taken over and finished by master 4. State, limits and part 2:
  `docs/plan/slices/12-collections-and-trips.md`. Merged in PR 138 and live (version `d48e3981b31f`,
  `live_check.py` 24 of 24, Home and My trips viewed in en and he). Trips cannot be saved live until the migrations below are applied.
- **B4-DESKTOP-FIX**: the desktop Home is repaired. Title and tools sit side by side only when the frame has room at the chosen text size
  (a container query in rem), otherwise the phone layout. New CI check `scripts/screens/first_view_test.py` (375 to 1920 px, en and he,
  signed out and in, 100% and 200% text): 61 of 121 on the old CSS, 121 of 121 now. It imports `Handler`, `STATE`, `check`, `set_env` and
  `wait_ready` from `run.py`. Live and checked on 2026-12-17: version `3c3b2bae92dd`, Home at 375, 768, 1280 and 1440 px in en and he,
  `live_check.py` 24 of 24. Small side effect, not measured: other framed screens have 1rem less space after the title.
- Docs only: `AUDIT-2026-12-17.md` (16 scores, 4.8 of 10, ten ranked fixes), 19 shots, three slices at the top of `PLAN.md`.
- Before it, 2026-12-16: PRs 130 to 135 (slice 11 part 2, a1, a9, a9b, a13 code part).

## Found, live now
- B4-CLEAR-ERRORS (built, see `PLAN.md`): a message per wrong date box, a title and focus per screen, a sign-in page that promises nothing while
  sign-in is off (new `GET /api/auth/status`), and no "saved" when the browser refuses storage. Proof: `scripts/screens/clear_errors_flow.py`.
  Still open, same family: `entry.savedSignedOut` says "Sign in to keep it safe online" even while sign-in is off.
- `gh pr merge --delete-branch` also removes a linked worktree of that branch. To keep one, merge without the flag.
- Run `live_check.py` with `/usr/bin/python3`. A loaded Mac makes the browser suites stall or fail: wait for the load to drop.

## Not done / known issues
- **F4 (backlog, keep):** desktop 1440 layout is a 910 px framed column; header tools mid-row; a two-column story and timeline is the fix. Larger design task.
- Not live: migrations 0003 to 0008, the purge Worker, provider removal, the AI key (owner desk). Live schema 0002.
- Control room order still open: a10 photo Undo and timeline, a4 slice 17, a5 slice 19 code, a6 slice 23, a8 slice 18 retry, a7 slice 16 draft files, a12 B4-BACKUP-BUILD code, a11 B4-M1 cleanup last.
- a13 owner part: continuity statement, privacy texts (Omer Hanegbi or Omri Siri), VoiceOver walkthrough.

## Open decisions (need the owner)
1. One live-database yes per migration 0003 to 0008 and the purge Worker | recommended: yes after counsel reads the 30-day text.
2. Slice 12 map: no map library or basemap is vendored. | recommended: part 1 draws the trip points as a plain SVG plot (no tiles, no new host); a real basemap needs a licence and 3 sources.
3. AI key and model; new name from five (recommended TellBeacon); Auth0 Management keys.

## Next session prompt
> Model: Sonnet. Effort: medium. Open in: /Users/zim/Claude Code/time-capsule (never the parent).
> Read CLAUDE.md and docs/plan/sign-in-and-saving.md. Build B4-DRAFT-OWNER only, on `feat/b4-draft-owner`.
> Done when: its five points in that file hold, with tests, shown at 375 px. Out of scope: live database or
> account steps, deleting any branch or worktree. After it: B4-MIGRATE-ONE.
