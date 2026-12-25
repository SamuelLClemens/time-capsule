# Handoff: 2026-12-25 (be4now: seaside Home is live)

## Shipped
- [PR 155](https://github.com/SamuelLClemens/time-capsule/pull/155), merge `2bb55a5`: Home in the seaside look,
  day and night, with a self-hosted Rubik Hebrew subset and its licence. Live, version `a5530d0e1481`.

## Verified
- Local: `check.py` and every screen suite passed. Independent checker: PASS after two rounds of faults.
- CI: `guards` and `screens` green. Live: 375 and 1440 (night), seaside drawn, no sideways scroll.
- `live_check.py`: 23/24; the one failure is the signed-out `/api/me` 401 console line.

## What still stops be4now from being public
We can do, in this order (one slice each):
1. `entry.savedSignedOut` promises online saving while sign-in is off; make every such line true.
2. Saved pages without a photo look plain; carry the seaside look to My stories and the story page.
3. Desktop 1440 layout on the other screens (audit item F4).
4. Small Home faults: 4 px bubble overlap on the roof at 390 and 430; "be4now" splits at 320 px with 200% text;
   the Skip link shows "That page is not here"; browser theme colour is still cream.
5. `live_check.py` should expect the signed-out 401.
6. Privacy and terms pages are marked draft: finish the text we can, then the owner reads it.

Needs the owner:
- Database migrations 0003 to 0008 (live schema is 0002), the purge Worker, provider removal: a written yes each.
- AI key and sign-in keys. The live Home shows no Sign in button (cause not checked this session).
- Logo; the final read of privacy and terms; a real phone trial with family.

## Traps
- gitleaks can read a manifest line such as `css/tokens.css` plus its file hash as a key. It happened once on #155
  (checked: a SHA-256 prefix). It can return on any change to that file.
- `gh pr merge --delete-branch` removes a linked worktree of the branch.
- The main checkout holds an uncommitted edit in `docs/plan/ideas.md` (not from this session), so it could not
  pull `main` (3 commits behind). Leave the edit; its author commits it on a branch.
- Keep the stash in the main checkout.

## Playbook changes
- None.

## Open decisions (need the owner)
- None new.

## Next session prompt
```text
be4now project manager. Read docs/HANDOFF.md, CLAUDE.md and the playbook. Work down "We can do", one item at a
time: a builder builds, a checker checks, merge on green, live check, short report to the CEO session (id: line 1
of /Users/zim/HQ/CEO-NOW.md). Start with item 1. Sonnet, medium. Stop and /handoff at 73% weekly use or about
155k context. No live database, DNS or account write without the owner's yes in that session.
```
