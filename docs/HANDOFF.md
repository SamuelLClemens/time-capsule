# Handoff: 2026-12-25 (be4now, sign-in and saving plan, B4-SCREEN-AWAKE)

## 2026-12-25 (B4-SCREEN-AWAKE)
- Built: the screen stays on while the mic listens; words still being worked out are kept when listening is cut
  off (also when the browser ends a round by itself); a device that cannot hold the screen on is told so.
- **Open: the real-phone trial** (steps in `plan/screen-awake.md`). Not tried on any real device.
- `live_check.py www.be4now.com` before the change: 23 of 24. The one failure is the console line for the 401
  from `/api/me` when signed out (there since PR 145). Follow-up: the check should expect it.
- Playbook changes: none.

## 2026-12-25 (project manager)
- Owner decisions: `plan/decisions.md`; order: `plan/sign-in-and-saving.md` (PR 152). Sign-in: Google only.
  One live-database yes per migration file (none given yet). AI off for now. $0.
- **B4-DRAFT-OWNER** (this PR): words, photos and interview answers waiting on a device go only to the account
  that made them. A tab left behind by a sign-out or account switch sends nothing and restarts; if the person
  typed on it, it restarts when they leave the screen. The server refuses a write naming another account
  (`X-Account`, 401 `wrong_account`). Proof: `scripts/test_draft_owner.mjs`, `scripts/screens/draft_owner_flow.py`.
  Not tried: a real device, a live sign-in, real storage events between two real tabs.
- Owner answer: words written signed out stay after sign-out; they upload only after someone says yes.
- Bedtime stories: backlog only, `plan/bedtime-stories.md` (verdict: change, not now).
- Old be4now chat (50965715), still open: "Sign in to keep it safe online" shows while sign-in is off; the fun and
  psychology scores are not done; B4U-1 to B4U-6 are in the workspace `reports/owner-desk-2026-12-17.md`.
- The three owner notes of 2026-12-20 to 23 (full translation; on-device speech dropped; year-only date rule, not built)
  are now in `plan/ideas.md` (this PR). Keep the stash in the main checkout.
- Playbook changes: none.

## Earlier (2026-12-17)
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
1. One live-database yes per migration 0003 to 0008 and the purge Worker.
2. Slice 12 map: plain SVG points for part 1 (recommended); a real basemap needs a licence and 3 sources.
3. New name from five (recommended TellBeacon). AI key: waits (AI is off).

## Checks before the push (2026-12-25)
All browser suites, local API tests (248 of 248) and guards pass. Twice in two extra runs, `axe_test` audited a
screen before it had drawn (a different screen each time, under high load): if it recurs, fix `run.wait_ready`.

## Next session prompt
> **First: design update** (owner, 2026-12-25). Read `docs/plan/design-update.md` and do steps 1 to 6. Opus high
> for plan and critique, Sonnet helpers for captures. Done when: the owner has seen rendered options and picked one.
> No production screen change before that. B4-MIGRATE-ONE (below) comes after.
>
> Model: Sonnet. Effort: medium. Open in: /Users/zim/Claude Code/time-capsule (never the parent).
> Read CLAUDE.md and docs/plan/sign-in-and-saving.md. Do B4-MIGRATE-ONE only, on `feat/b4-migrate-one`.
> Done when: a written procedure applies 0003 alone to a local database that holds 0001 and 0002, records its name,
> and a second run adds nothing. Out of scope: any live database, account or deploy step without the owner's yes;
> deleting any branch or worktree.
