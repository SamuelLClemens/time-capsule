# Handoff: 2026-12-26 (be4now: seaside design attempt 2)

## Shipped
- A saved story opens as a reading page (`site/js/screens/entry-read.js`); editing, AI help, photos and versions sit
  behind "Change something". Interview: large question, visible listening state, two columns from 60rem.
- Fixed: empty Save error position and focus; late replies no longer repaint another screen or drop typed words.

## Verified
- Builder ran every guard and screen flow. A fresh checker failed two versions on data safety, then passed
  `2316df9` (retest of the two last faults, story and story AI flows).
- Design is still below the owner's bar of 85: failed attempt 2 of 3. Scores, faults and pictures: workspace
  `reports/be4now-design-2026-12-25/` (`critic-seaside-screens.md`, `attempt2/`). Pictures predate the last
  behaviour fixes. After a third failure, find better tools first.
- Not tested: real server, phone, microphone, Safari, screen reader; new Hebrew strings have no native review.

## Owner decision (2026-12-26, relayed by the CEO chat)
"finish the one seaside screen you are on, then do fixes only, no new building, until the owner approves the
Zimpost design system" (the CEO chat's wording). My reading: this slice covered both screens.

## What still stops be4now from being public
Fixes (allowed now):
1. "Keep" drops words typed while an AI proposal shows (same before this change).
2. Small Home faults: 4 px bubble overlap on the roof at 390 and 430; "be4now" splits at 320 px with 200% text;
   the Skip link shows "That page is not here"; theme colour still cream. After a signed-out save the photo
   hint "Save the story first" still shows. The opened wait setting repeats its label.
3. Privacy and terms pages are marked draft: finish the text we can, then the owner reads it.

New building (on hold): design attempt 3, the seaside look on My stories, timeline, collections and trip,
desktop 1440 layout (audit F4).

Needs the owner:
- Database migrations 0003 to 0008 (live schema 0002), purge Worker, provider removal: a written yes each.
- AI key and sign-in keys; the live site has no Sign in button until the sign-in provider is set.
- Logo; final read of privacy and terms; a real phone trial with family; removing `noindex` at launch.

## Traps
- gitleaks can read a manifest line (`css/tokens.css` plus its hash) as a key (a SHA-256 prefix).
- `gh pr merge --delete-branch` removes a linked worktree of the branch.
- The main checkout's `docs/plan/ideas.md` edit is identical to `origin/main`; restoring it lets `main` pull.
- Keep the stash in the main checkout.
- `/usr/bin/python3` runs `live_check.py`; the python.org 3.13 has no certificates.

## Playbook changes
- None.

## Next session prompt
```text
be4now project manager. Read docs/HANDOFF.md, CLAUDE.md and the playbook. Fixes only until the owner approves
the Zimpost design system: take "Fixes" in order, a builder builds, a fresh checker checks, merge on green, live
check, short report to the CEO session (id: line 1 of /Users/zim/HQ/CEO-NOW.md). Sonnet, medium. Stop and
/handoff at 73% weekly use or 150k context. No live database, DNS or account write without the owner's yes.
```
