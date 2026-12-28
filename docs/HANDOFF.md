# Handoff: 2026-12-28 (be4now: open faults, security review fixes, photos on the timeline)

## Shipped
- PR 168 (`9047af5`): words typed after an offline save are sent; a refused Keep is in view. Live check 24/24.
- PR 171 (`34a369e`): queued photos are kept, AI allowance counted correctly, a removed address is signed out.
- PR 172 (`1dabca4`): findings 3 to 7, photos on the timeline, purge and upload hardening. CI green (guards,
  screens, Pages). Merged 14:46 UTC on the CEO chat's order, after that chat's earlier 14:40 limit.
  Live check after the merge: 24/24. The `main` CI run was still going when this was written.

## Verified
- PR 171 and 172: CI green (guards, screens). PR 172 also API 253/253, `test_*.mjs` and `check.py` locally;
  its screen suites ran in CI only (the local Chrome lock stayed busy).
- Security review 2026-12-28: code reading only; no cross-account access or committed secret found. Not
  checked: diff, interview and story rules, most screens, `offline.js`, live configuration, dependencies.
- Not proven: real phone, Safari, screen reader, the behaviour on the live site (sign-in is off), pictures of
  the new timeline thumbnails and layout fixes (no screenshot was looked at), skip link ring (unknown).
- Before sign-in is turned on: check `AUTH_ALLOWLIST`; an empty or wrong value signs everyone out.

## Still from before
- Legal text (PR 163) stays a draft; new Hebrew needs native review.
- Design is below the owner's bar of 85 (attempt 2 of 3): workspace `reports/be4now-design-2026-12-25/`.
- Open faults: `docs/plan/open-findings-2026-12-27.md`; items 8 to 10 are new.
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
- The merged 2026-12-27 plan is NOT approved. Its choices are answered (4: keep the recordings; 5: AI stays
  at $0; 6: Hebrew serif shown in pictures); answers are not a build order.
- 2026-12-27 or later, relayed by the CEO chat: the owner answered "Not now" to the privacy page text step.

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
1. Voice recordings against "no voice clip is stored", and consent per story | recommended: decide before any build.
2. Limits per account on stories and photo storage | recommended: set them before sign-in opens.

## Next session prompt
```text
Model: Sonnet. Effort: low. Open in: /Users/zim/Claude Code/time-capsule
be4now project manager. Read CLAUDE.md, the playbook and docs/HANDOFF.md. Start no new slice without an order;
the owner answered "Not now" to the privacy text step. Ask the
CEO chat (id: line 1 of ~/HQ/CEO-NOW.md). Out of scope without the owner's yes: voice storage, live
database, DNS, accounts, the merged plan.
```
