# Handoff — 2026-10-10

## Shipped
- GitHub setup on the free plan: the pre-push hook, the `main-via-pr` check, gitleaks, Dependabot, templates and a
  README — `feat/github-setup` — https://github.com/SamuelLClemens/time-capsule/pull/6 (merged as 91282c5)
- The project in small parts: the plan, the research and the guards — `feat/project-parts` —
  https://github.com/SamuelLClemens/time-capsule/pull/7 (merged as f0a9d15)
- The plan improvements (family and friends, the weekly question, the launch promises, 25 slices), the issue
  links, the verified competitor research and this handoff — `feat/plan-and-research` —
  https://github.com/SamuelLClemens/time-capsule/pull/39 (open; the owner merges)
- Through the API, without a PR: squash merge only, branches deleted after merge, only GitHub-owned actions pinned
  to full SHAs, Dependabot alerts and security updates, 8 labels, 7 milestones. Issues: #3 to #5 (decisions),
  #8 to #32 (slices 1 to 25), #33 to #38 (ideas).

## Verified
- Every setting re-read through the API; the Dependabot alerts endpoint returned 204.
- Pre-push hook, fed sample ref lines: pushing or deleting `main` exits 1, a `feat/` push exits 0. The real pushes
  of both branches passed through it.
- `main-via-pr`, run read-only: it flags `dea558e` (the kickoff push) and passes the merge commits of PRs #1 and #2.
- PR #6 checks: all guards ok; gitleaks matched its SHA-256, scanned 5 commits and found no leaks.
- The split: 625 of 681 old non-empty lines moved verbatim; the rest are 45 headings, 8 rewritten references and
  the old index introduction. The moved guard code is identical in AST form. Every planted fault failed: a syntax
  error, a 1,501-line file, a 301-line router, a fake key, `margin-left`, a missing translation key, a 12,001-byte
  doc, a doc missing from the map, and a map entry for a missing file.
- A slice-1 session start now reads 21,281 bytes instead of 45,796.
- Competitor rows: a second pass re-read the vendor pages, and its 8 differences and 7 resolved unknowns were each
  re-checked on the vendor page before editing.
- The shareable competitor page renders at 375 and 1280 px, light and dark, with no sideways scroll (headless
  Chrome over CDP). Its link is in the conversation, not in the repository.
- On `main` after both merges, `guards` and `main-via-pr` passed for 91282c5 and f0a9d15, and Dependabot's
  first run under the "full SHA pins" rule succeeded.

## Not done / known issues
- The Projects board waits for the owner to run `gh auth refresh -h github.com -s project`; then the 31 issues go
  on it.
- GitHub Free gives `main` no server-side protection. The pre-push hook works only on clones that ran
  `git config core.hooksPath .githooks`, and `main-via-pr` reports after the fact.
- Node is not installed; slice 5 needs it.

## Open decisions (need the user)
1. Where the database and media are stored (issue #3). Recommended: ask the organization's legal contacts now, and
   use automatic placement if they set no requirement. Needed before slice 5.
2. The name and domain (issue #4). Recommended: Orbit Stories after the trademark check; re-run
   `scripts/domain-check.py` just before buying.
3. The legal review topics (issue #5), which now include stories about other people, consent, invitations, the
   weekly email, circles with children and a continuity statement. Recommended: send them now.

## Next session prompt
> Open a new session in /Users/zim/Claude Code/time-capsule on Sonnet, after PR #39 is merged. Read
> CLAUDE.md and docs/HANDOFF.md. Run /slice for slice 1: skeleton deploys (issue #8). Read only
> `docs/plan/slices/01-skeleton-deploys.md` and the parts its "Read also" line names.
> Done when: the `*.pages.dev` URL shows Home with a placeholder emblem at 375px and 1280px, day and night; Hebrew
> sets `dir="rtl"` and mirrors the layout; `curl -sI` shows the CSP and security headers; the PR preview URL
> works; the PR says `Closes #8`.
> Out of scope: sign-in, backend, AI, real content, service worker. Every function gets JSDoc types from the start.
