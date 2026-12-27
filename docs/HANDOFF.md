# Handoff: 2026-12-27 (be4now: plain privacy, terms and about text)

## Last piece: plain legal text (plan A4), PR 163 merged (`447f516`)
- Live check 24/24; live privacy, terms and about full pages viewed at 375 px, English only, every body string
  matches `en.json`, no sideways scroll.
- The about, privacy and terms text (`legal.*`, en and he) and the three drafts in `docs/plan/` now state what the code
  does; switchable parts are worded as "where switched on". The draft label stays. New Hebrew needs native review.
- Owner choices and sentences not yet true: workspace `reports/questions/2026-12-27-be4now-privacy-terms.md`.
- Seen, not changed (outside this piece): `signin.why` still names an email code or Google; `account.exportBody` does
  not mention the 40 MB photo limit; `delete.m2` says the provider record stays, even where its removal is set up.

## Shipped
- Home faults: PR 162 merged (`c40b5d9`); live check 24/24 (reported by the manager).
- In PR 162: Home bubble and roof box overlap, "be4now" split at
  320 px with 200% text, Skip link, sky theme colour (new `theme` guard), photo hint after a signed-out save,
  repeated wait label, lost second AI reply, and a refused "Keep" with a second request waiting now shows its message beside the reply.
- Before that: PR 159 (Keep leaves typed words), PR 157 (story reading page, interview layout, late replies).

## Verified
- Two fresh checkers on the rendered screens (stubbed server), 375 and 1440 px, Home also 320, 390 and 430,
  English and Hebrew, day and night. The second found a false "Saved" message; that change was removed.
- Not tested: real server, real device, Safari, screen reader, installed app title bar; the new Hebrew string has
  no native review.
- Design is still below the owner's bar of 85 (attempt 2 of 3 failed): workspace
  `reports/be4now-design-2026-12-25/`. After a third failure, find better tools first.

## Open faults (known, not fixed)
- Signed in, saved offline: the "once it is online" line does not change after reconnect. Words typed after that
  save wait for another Save, while the line still says they will go online.
- Refused "Keep" with no second request: the message is only in the upper status line, off screen (as before).
- 1440 px, English, 200% text: the Home bubble overlaps the roof by 51.4 px (unchanged; the test leaves this case out).
- The bubble tail still touches the roof at 320 and 375 px (read as intended: it points at the house).
- Minor: the Skip link focus ring cuts across the About header stripes.
- 404 page and old cream screens sit under a sky-coloured bar.
- Two one-time test crashes (`story_flow`, `first_view_test`) did not recur in repeat runs; cause unknown.

## Order of work
The order is in `docs/plan/next-2026-12-26.md`. The "fixes only" hold of 2026-12-26 ended the same day with the
owner's approval of the design system (recorded in the CEO's notes, relayed).

## What still stops be4now from being public
Fixes (first):
1. Privacy and terms stay draft: the owner's answers to the question file, native Hebrew review and the
   owner's final read remain (the text we could finish shipped in PR 163).
2. The year-only date rule (plan A1) and the open faults above.

Product choice, not built: if typed words survive Keep, the next Save makes a version without the AI change.

Later (after sign-in and saving): design attempt 3, the seaside look on My stories, timeline, collections and trip,
desktop 1440 layout (audit F4).

Needs the owner:
- Database migrations 0003 to 0008 (live schema 0002), purge Worker, provider removal: a written yes each.
- AI key and sign-in keys; the live site has no Sign in button until the sign-in provider is set.
- Logo; final read of privacy and terms; a real phone trial with family; removing `noindex` at launch.
- Contact mailbox and backup account (from the CEO's open-work list, not checked here).
- Design attempt 2 pictures are owed; no attempt 3 without the owner.

Before launch: run `/security-review` (not run yet). PR 158 (dependency bump) is merged.

## Older local work (checked against git 2026-12-26; remove nothing without the owner's yes)
- `b4-p15-sessions-017daa` worktree looks uncommitted, but it shipped in PR 110 (only one `PLAN.md`
  status line differs). Do not commit it again.
- `design/update-options`, `docs/design-update`, `docs/handoff-seaside-home`: docs only, no merged PR;
  their decisions are on `main`, and their handoffs are old. Do not merge them.
- The stash is already in `docs/plan/ideas.md`.

## Traps
- gitleaks can read a manifest line (`css/tokens.css` plus its hash) as a key (a SHA-256 prefix).
- `gh pr merge --delete-branch` removes a linked worktree of the branch.
- Keep the stash in the main checkout.
- `/usr/bin/python3` runs `live_check.py`; the python.org 3.13 has no certificates.
- A new worktree needs `npm ci` before `check.py` (type guard).

## Unbuilt ideas
- chat: `local_0d8ef724-ff93-4ee4-908d-58f749842e1d`
- The merged 2026-12-27 plan is NOT approved to build. Choices 1, 2, 3, 7, 8 are recorded (relayed) in
  `docs/plan/ideas.md`; 4, 5 and 6 are open. An account for choice 8 needs its own yes.
- Fix `signin.why`, `delete.m2` and `account.exportBody` (see above) once the owner answers.

## Playbook changes
- None.

## Next session prompt
```text
Model: Sonnet. Effort: medium. Open in: /Users/zim/Claude Code/time-capsule
be4now project manager. Read docs/HANDOFF.md, docs/plan/next-2026-12-26.md, CLAUDE.md and the playbook.
Take only approved work, fixes first; the merged 2026-12-27 plan is not approved to build (choices 4, 5,
6 open, see docs/plan/ideas.md). A builder builds, a fresh checker checks, merge on green, live check,
short report to the CEO session (id: line 1 of ~/HQ/CEO-NOW.md). Use the weekly limit in the CEO's
latest note; /handoff at 150k context. No live database, DNS or account write without the owner's yes.
Done when: the slice is merged, verified live and the handoff is correct.
```
