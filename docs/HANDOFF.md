# Handoff: 2026-12-26 (be4now: Keep leaves typed words)

## Shipped
- "Keep" on an AI proposal no longer empties words typed in the "Tell me what to change" box
  (`site/js/screens/story-ai.js`, branch `feat/b4-keep-typed`).
- Story box: the same fault was already fixed by PR 157 (`hold()` in `entry.js`); no change needed there.
- Before it (PR 157): story reading page, interview layout, late-reply data safety fixes.

## Verified
- New checks failed 3 of 78 before the fix and pass after. A fresh checker passed it at 375 and 1440 px
  (stubbed server): `check.py`, story AI 78/78, story 85/85, points 51/51, axe 235/235.
- Story box: its test fails (8 of 72) when `hold()` is deliberately broken, so it does guard the words.
- Not tested: real server, phone, microphone, Safari, screen reader; new Hebrew strings have no native review.
- Design is still below the owner's bar of 85 (attempt 2 of 3 failed): workspace
  `reports/be4now-design-2026-12-25/`. After a third failure, find better tools first.

## Owner decision (2026-12-26, relayed by the CEO chat)
"finish the one seaside screen you are on, then do fixes only, no new building, until the owner approves the
Zimpost design system" (the CEO chat's wording). My reading: this slice covered both screens.

## What still stops be4now from being public
Fixes (allowed now):
1. Small Home faults: 4 px bubble overlap on the roof at 390 and 430; "be4now" splits at 320 px with 200% text;
   the Skip link shows "That page is not here"; theme colour still cream. After a signed-out save the photo
   hint "Save the story first" still shows. The opened wait setting repeats its label.
2. Privacy and terms pages are marked draft: finish the text we can, then the owner reads it.
3. A second AI request sent while Keep is under way loses its on-screen reply (same before; typed words stay).

Known, a product choice and not built: when typed story words survive Keep, the box shows the old text plus
those words while the server holds the kept version; the next Save makes a version without the AI change
(the kept version stays in the version list).

New building (on hold): design attempt 3, the seaside look on My stories, timeline, collections and trip,
desktop 1440 layout (audit F4).

Needs the owner:
- Database migrations 0003 to 0008 (live schema 0002), purge Worker, provider removal: a written yes each.
- AI key and sign-in keys; the live site has no Sign in button until the sign-in provider is set.
- Logo; final read of privacy and terms; a real phone trial with family; removing `noindex` at launch.
- Contact mailbox and backup account (from the CEO's open-work list, not checked here).
- The design attempt 2 pictures are still owed to the owner; no attempt 3 without the owner.

Before launch: run `/security-review` (not run yet). Open PR 158 (dependency bump) is not reviewed.
The email provider comparison is in closed PR 76.

## Older local work (checked against git 2026-12-26; remove nothing without the owner's yes)
- `b4-p15-sessions-017daa` worktree looks uncommitted, but it shipped in PR 110 (only one `PLAN.md`
  status line differs). Do not commit it again.
- `design/update-options`, `docs/design-update`, `docs/handoff-seaside-home`: docs only, no merged PR;
  their decisions are on `main`, and their handoffs are old. Do not merge them.
- The stash (translation request) is already in `docs/plan/ideas.md` on `main`.

## Traps
- gitleaks can read a manifest line (`css/tokens.css` plus its hash) as a key (a SHA-256 prefix).
- `gh pr merge --delete-branch` removes a linked worktree of the branch.
- Keep the stash in the main checkout.
- `/usr/bin/python3` runs `live_check.py`; the python.org 3.13 has no certificates.
- A new worktree needs `npm ci` before `check.py` (type guard).

## Playbook changes
- None.

## Next session prompt
```text
be4now project manager. Read docs/HANDOFF.md, CLAUDE.md and the playbook. Fixes only until the owner approves
the Zimpost design system: take "Fixes" in order, a builder builds, a fresh checker checks, merge on green, live
check, short report to the CEO session (id: line 1 of /Users/zim/HQ/CEO-NOW.md). Sonnet, medium. Stop and
/handoff at 73% weekly use or 150k context. No live database, DNS or account write without the owner's yes.
```
