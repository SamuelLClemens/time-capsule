# Handoff: 2026-12-27 (be4now: a year alone is saved as that year)

## Shipped
- B4-YEAR-ONLY (plan A1, owner 2026-12-23): PR 165 merged (`1746a37`), live. Changing only the year of a new,
  unsaved story sets month and day to "Not sure"; the message sits under the date boxes. New test
  `scripts/screens/year_only_flow.py` (in CI).
- The same day, earlier: plain privacy, terms and about text (PR 163, `447f516`) and the Home faults
  (PR 162, `c40b5d9`, which also held the lost second AI reply).

## Verified (PR 165)
- CI green; `year_only_flow` 68/68, axe 235/235, `run.py` 1054/1054; a fresh checker and a code review
  (their three findings fixed before merge).
- Live: check 24/24. At 375 px, signed out, on www.be4now.com: typing 1974 set both boxes to "Not sure",
  Save kept it on the device, and My stories shows "1974". Nothing written to the live database.
- Not proven: real phone (the keyboard may cover the message), Safari, screen reader, 200% text, two tabs.
- By the owner's rule, as before: a year change after a Save attempt keeps month and day.

## Legal text (PR 163)
- The `legal.*` text (en, he) and the drafts in `docs/plan/` state what the code does; the draft label stays.
  New Hebrew needs native review. Open choices: workspace `reports/questions/2026-12-27-be4now-privacy-terms.md`.
- Seen, not changed: `signin.why` names an email code or Google; `account.exportBody` omits the 40 MB photo
  limit; `delete.m2` says the provider record stays, even where its removal is set up.
- Design is below the owner's bar of 85 (attempt 2 of 3): workspace `reports/be4now-design-2026-12-25/`.
  After a third failure, find better tools first.

## Open faults
Checked against the code (plan A0, PR 167): `docs/plan/open-findings-2026-12-27.md` (19 open, 4 unknown).
Most harmful: words typed after an offline save are not sent although the screen says they will be, and a
refused "Keep" message is off screen. No live user meets either while sign-in and AI are off.

## Order of work
The order is in `docs/plan/next-2026-12-26.md`. The "fixes only" hold of 2026-12-26 ended the same day with the
owner's approval of the design system (recorded in the CEO's notes, relayed).

## What still stops be4now from being public
Fixes (first):
1. Privacy and terms stay draft: the owner's answers to the question file, native Hebrew review and the
   owner's final read remain (the text we could finish shipped in PR 163).
2. The open faults in the findings file.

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
- chat: `local_f1511d05-76cd-4ca1-8bd1-967d305d6476` (before it: `local_0d8ef724-ff93-4ee4-908d-58f749842e1d`)
- No new idea from the owner in this chat.
- The merged 2026-12-27 plan is NOT approved to build. Choices 1, 2, 3, 7, 8 are recorded (relayed) in
  `docs/plan/ideas.md`; 4, 5 and 6 are open. An account for choice 8 needs its own yes.
- Fix `signin.why`, `delete.m2` and `account.exportBody` once the owner answers.

## Playbook changes
- One trap: a field message gets its own live region beside the field.

## Open decisions (need the owner)
1. Choices 4, 5 and 6 of the merged plan (`docs/plan/ideas.md`) | recommended: keep the plan unbuilt until answered.

## Next session prompt
```text
Model: Sonnet. Effort: medium. Open in: /Users/zim/Claude Code/time-capsule
be4now project manager. Read docs/HANDOFF.md, docs/plan/next-2026-12-26.md, CLAUDE.md and the playbook.
Also read docs/plan/open-findings-2026-12-27.md. Next: open faults 1 and 2 there, if the CEO confirms them as
the next slice. The merged
2026-12-27 plan is not approved to build (choices 4, 5, 6 open). A builder builds, a fresh checker checks,
merge on green, live check, short report to the CEO session (id: line 1 of ~/HQ/CEO-NOW.md). Use the weekly
limit in the CEO's latest note; /handoff at 150k context. No live database, DNS or account write without
the owner's yes. Done when: the slice is merged, verified live and the handoff is correct.
```
