# Handoff: 2026-12-25 (be4now design update: seaside picked)

## Shipped
- Design options and the owner's pick. Branch `design/update-options` (docs only, no PR yet: goes with the next code PR).
- No production screen changed. `site/` and tokens are untouched.

## Verified
- Pick: "A, seaside (Recommended)" (2026-12-25, CEO chat, relayed): boxed small buttons, family photo or plain page
  instead of a drawn relative, ends the cream-paper rule for rebuilt screens. See `plan/design-update.md`.
- Proof with three unlike stories: 6 renders at 375 px, no sideways scroll, no target under 64px, lowest text contrast
  4.75 (large bold, day). Files: workspace `reports/be4now-design-2026-12-25/` (`pick/`, `proof/`, `directions/`).
- Fresh critic: first screens match the pick; saved pages without a photo read plain, a bit like a form.
- Phone trial of screen-awake: owner answered "Tested: it works" (only the screen staying on was asked).

- Hebrew font (2026-12-25, CEO chat, relayed): "Yes (Recommended)": ship Rubik with its licence text, after the
  licence file is checked. The proof pictures were shown; no separate answer on them was asked.

## Not done / known issues
- Not tested: a real photo in the slot, Hebrew by a native reader, 1280 px, border contrast, a real older parent.
- ChatGPT's design reply could not be read.
- `live_check.py` should expect the signed-out `/api/me` 401 console line (small code fix).
- Earlier still open: `entry.savedSignedOut` promises online saving while sign-in is off; desktop 1440 layout (F4);
  not live: migrations 0003 to 0008, purge Worker, provider removal, AI key (live schema 0002); a10, a4 to a8, a12, a11,
  a13 owner part (continuity, privacy texts, VoiceOver). Detail: git history of this file, `PLAN.md`.
- Keep the stash in the main checkout. `gh pr merge --delete-branch` also removes a linked worktree of that branch.

## Playbook changes
- Section 9: the 2026-12-25 look decision.

## Open decisions (need the owner)
1. One live-database yes per migration 0003 to 0008 and the purge Worker.
2. Slice 12 map: plain SVG points (recommended). New name from five (recommended TellBeacon).

## Next session prompt
> Model: Sonnet (plan and critique in Opus subagents). Effort: medium.
> Open in: /Users/zim/Claude Code/time-capsule
> Read CLAUDE.md, docs/HANDOFF.md and docs/plan/design-update.md (branch `design/update-options`).
> Build seaside slice 1: tokens and buttons (day and night), inline styles moved to stylesheets for the CSP.
> Then slice 2: home, listening, saved. Then the other screens. Hebrew font Rubik: owner said yes; check its licence file first.
> Done when: slice 1 passes local guards, 375 px screenshots in en and he, fresh critic, PR merged on green CI.
> Out of scope: database, accounts, new features.
