# Handoff: 2026-12-28 (be4now: words typed after an offline save are sent; a refused Keep is in view)

## Shipped
- Open faults 1 and 2 | `fix/b4-offline-words-keep` | PR 168 merged (`9047af5`), live.
- The same PR: "The project in one minute" in the playbook, older text moved to `docs/PLAYBOOK-ARCHIVE.md`,
  and the owner's answers of 2026-12-27 in `docs/plan/decisions.md`.

## Verified (PR 168)
- CI green (guards, screens). Locally 14 screen suites passed: `story_flow` 110/110, `story_ai_flow` 109/109,
  `run.py` 1054/1054, axe 235/235. The new checks fail without the code they cover.
- A checker tried to break it: refused Keep passed at 375 and 1440 px, 200% text and Hebrew night. It found
  three faults in the first fix (all fixed); the last one, fixed after its final run, has its own test.
- Live: check 24/24; `entry.js`, `store.js`, `story-ai.js`, `sw.js` and the manifest match the merge commit.
- Not proven: the behaviour itself on the live site (sign-in is off), real phone, Safari, screen reader,
  real network loss, two tabs, another account with a waiting story.

## Still from before
- Legal text (PR 163) stays a draft; new Hebrew needs native review.
- Design is below the owner's bar of 85 (attempt 2 of 3): workspace `reports/be4now-design-2026-12-25/`.
- Open faults: `docs/plan/open-findings-2026-12-27.md`; items 6 and 7 are new (unsent words after an unusable
  date and leaving the screen; "will go online" after a refused upload).
- The order of work is in `docs/plan/next-2026-12-26.md`.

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
- chat: `local_717e94d4-64cf-4f45-9e59-8c4ed2241897`
- Queued (owner answers 2026-12-27, relayed; `docs/plan/decisions.md`, `ideas.md`): put the operator name and
  info@be4now.com on the pages; rewrite untrue page sentences, build the features, restore the promises; add an
  under-16 age check; show one Hebrew serif in the next design pictures; keep voice recordings (decision only:
  do not build or enable storage yet).
- "Build" means branch, tests and PR only. Each live database file, deploy setting, provider, account or cost
  needs its own yes.
- The merged 2026-12-27 plan is NOT approved. Choices 4, 5 and 6 are open.

## Traps
- `gh pr merge --delete-branch` removes a linked worktree of the branch. GitHub removes the remote branch itself.
- One headless Chrome at a time across projects: waits of an hour happened. Start long suites in the background.
- `/usr/bin/python3` runs `live_check.py`. A new worktree needs `npm ci` before `check.py`.
- gitleaks can read a manifest line (`css/tokens.css` plus its hash) as a key.
- Remove no old worktree, branch or stash without the owner's yes (list: `git worktree list`, `git branch`).

## Playbook changes
- Added "The project in one minute"; older text moved to `docs/PLAYBOOK-ARCHIVE.md`. Its fresh-eyes test
  by a helper was not run.

## Open decisions (need the owner)
1. Choices 4, 5 and 6 of the merged plan | recommended: keep the plan unbuilt until answered.
2. Voice recordings against "no voice clip is stored", and consent per story | recommended: decide before any build.

## Next session prompt
```text
Model: Sonnet. Effort: medium. Open in: /Users/zim/Claude Code/time-capsule
be4now project manager. Read CLAUDE.md, the playbook, docs/HANDOFF.md and the 2026-12-27 part of
docs/plan/decisions.md. Next slice, if the CEO confirms it: the text slice (operator name, info@be4now.com,
untrue page sentences rewritten, en and he). Done when: merged on green CI, verified at 375 and 1440 px and
live. Out of scope: voice storage, live database, DNS, accounts, the merged plan. A fresh checker checks.
Report to the CEO session (id: line 1 of ~/HQ/CEO-NOW.md). Use the weekly limit in the CEO's latest note.
```
