# Handoff — 2026-10-11

## Shipped
- PR #39 merged as 965d9bc: the family-and-friends plan, the weekly question, the verified research and the
  slice issues.
- The interview and editing plan from owner round 6, on `feat/interview-and-editing`:
  https://github.com/SamuelLClemens/time-capsule/pull/40 (open; the owner merges). Two new parts,
  `docs/plan/interviewing.md` and `docs/plan/editing.md`. Slices 7, 10, 11, 21 and 22 carry the work.
  CLAUDE.md and the data, security, legal, accessibility, architecture and decisions parts follow.
- Through the API, without a PR: the titles and bodies of issues #14, #17, #18, #28 and #29 now match their
  slice files, and issue #5 has a comment with the five new legal topics.

## Verified
- All 7 guards pass on the branch, in the pre-commit hook as well as by hand.
- The 23 changed files contain no em dashes, en dashes or curly quotes. CLAUDE.md is 132 lines. The largest
  changed part, `docs/plan/interview.md`, is 7,504 bytes.
- The planned migrations run from 0001 to 0012 with no duplicates, and the old prompt name `interview.js`
  appears nowhere.
- `docs/PLAN.md` was rebuilt from the slice files: 25 slices, 25 issue links, 7,694 bytes.
- The five issues were re-read after the edit; each body starts with its new goal.

## Not done / known issues
- The Projects board waits for the owner to run `gh auth refresh -h github.com -s project`; then the 34 open
  issues go on it.
- GitHub Free gives `main` no server-side protection. The pre-push hook works only on clones that ran
  `git config core.hooksPath .githooks`, and `main-via-pr` reports after the fact.
- Node is not installed; slice 5 needs it.
- Slices 10, 11 and 22 grew. Each names a split into two PRs if it runs long.

## Open decisions (need the user)
1. Where the database and media are stored (issue #3). Recommended: ask the organization's legal contacts now,
   and use automatic placement if they set no requirement. Needed before slice 5.
2. The name and domain (issue #4). Recommended: Orbit Stories after the trademark check; re-run
   `scripts/domain-check.py` just before buying.
3. The legal review topics (issue #5), now with five more from round 6: answer links, consent given in
   person, off-the-record answers and the AI provider's retention, the help list, and the summaries kept
   between interviews. Recommended: send them now.
4. Where the help list for someone who may harm themselves comes from (decision 9). Needed by slice 10.

## Next session prompt
> Open a new session in /Users/zim/Claude Code/time-capsule on Sonnet, after PR #40 is merged. Read
> CLAUDE.md and docs/HANDOFF.md. Run /slice for slice 1: skeleton deploys (issue #8). Read only
> `docs/plan/slices/01-skeleton-deploys.md` and the parts its "Read also" line names.
> Done when: the `*.pages.dev` URL shows Home with a placeholder emblem at 375px and 1280px, day and night; Hebrew
> sets `dir="rtl"` and mirrors the layout; `curl -sI` shows the CSP and security headers; the PR preview URL
> works; the PR says `Closes #8`.
> Out of scope: sign-in, backend, AI, real content, service worker. Every function gets JSDoc types from the start.
