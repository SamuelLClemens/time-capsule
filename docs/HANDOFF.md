# Handoff: 2026-12-25 (be4now: seaside look on interview and story screens)

## Shipped
- [PR 155](https://github.com/SamuelLClemens/time-capsule/pull/155), `2bb55a5`: Home in the seaside look.
- This PR: the look on the interview, story entry and saved story screens (`site/css/seaside.css`); contrast tokens;
  the signed-out save message says only "Saved on this device."; `live_check.py` allows the signed-out 401.

## Verified
- Local: `check.py` and every screen flow passed. Independent checker: behaviour, layout and accessibility PASS
  (en and he, 375 and 1440, day and night, 200%).
- Design is below the owner's bar of 85 (attempt 1 of 3; after 3 failed attempts find better tools first).
  Scores and the change list: workspace `reports/be4now-design-2026-12-25/critic-seaside-screens.md`.
- Not tested: real phone, real microphone, Safari, photo upload, long Hebrew questions.

## What still stops be4now from being public
One slice each, in this order:
1. Design attempt 2 on interview and story page (the critic list above); include the empty-Save error fault.
2. My stories and timeline, collections, trip in the seaside look.
3. Desktop 1440 layout on the other screens (audit F4).
4. Small Home faults: 4 px bubble overlap on the roof at 390 and 430; "be4now" splits at 320 px with 200% text;
   the Skip link shows "That page is not here"; theme colour still cream. After a signed-out save the photo
   hint "Save the story first" still shows. The opened wait setting repeats its label.
5. Privacy and terms pages are marked draft: finish the text we can, then the owner reads it.

Needs the owner:
- Database migrations 0003 to 0008 (live schema 0002), purge Worker, provider removal: a written yes each.
- AI key and sign-in keys. Live Home has no Sign in button because `/api/auth/status` answers
  `{"available":false}`: the sign-in provider settings are not set on the live site.
- Logo; final read of privacy and terms; a real phone trial with family.
- Whether to remove `noindex` at launch (intentional until then).

## Traps
- gitleaks can read a manifest line (`css/tokens.css` plus its hash) as a key (checked once: a SHA-256 prefix).
- `gh pr merge --delete-branch` removes a linked worktree of the branch.
- The main checkout's `docs/plan/ideas.md` edit is identical to `origin/main`; restoring it lets `main` pull.
- Keep the stash in the main checkout.
- `/usr/bin/python3` runs `live_check.py`; the python.org 3.13 has no certificates.

## Playbook changes
- None.

## Open decisions (need the owner)
- None new.

## Next session prompt
```text
be4now project manager. Read docs/HANDOFF.md, CLAUDE.md and the playbook. Work down "What still stops", one item
at a time: a builder builds, a fresh checker checks, merge on green, live check, short report to the CEO session
(id: line 1 of /Users/zim/HQ/CEO-NOW.md). Start with item 1. Sonnet, medium. Stop and /handoff at 73% weekly use or
150k context. No live database, DNS or account write without the owner's yes in that session.
```
