# Handoff — 2026-10-10

## Shipped
- Kickoff: project rules (`CLAUDE.md`), the plan with 22 slices (`docs/PLAN.md`), guards
  (`scripts/check.py`, the pre-commit hook, the GitHub Actions workflow) — `main` — the initial commit.

## Verified
- `python3 scripts/check.py` on the empty project: all six checks `ok`; the parser self-test passed with jsc.
- Planted faults each failed as intended:
  - a syntax error (parse);
  - a 1,501-line file and a 301-line router (size);
  - a fake key (secrets);
  - `margin-left` (rtl);
  - a missing translation key (i18n).

  A commented-out rule and an `rtl-ok` print rule did not fail. The fixtures were removed, and a clean run
  was `ok` again.
- CI: the guards workflow runs on the first push to `main`; its result is reported in the kickoff conversation.

## Not done / known issues
- No app code yet; slice 1 builds the skeleton.
- Node is not installed; it is needed from slice 5.
- The name and competitor research from the kickoff conversation is in `docs/NAMING.md` and
  `docs/COMPETITORS.md` (branch `feat/name-research`).

## Open decisions (need the user)
1. Where the database and media are stored (one region such as the EU, or automatic). Needed before slice 5.
   Recommended: ask the organization's legal contacts now; use automatic placement if they set no requirement.
2. Name and domain. Recommended: "Orbit Stories". The registries showed `orbitstories.com` and
   `orbitstories.app` as unregistered on 2026-10-10, and a web search found no app with that exact name.
   The trademark check goes to the legal contacts. Register it soon if you choose it, because availability can
   change any day.
3. The legal review topics (`docs/PLAN.md` section 14). Recommended: send them now, because the data location
   blocks slice 5.

## Next session prompt
> Open a new session in /Users/zim/Claude Code/time-capsule on Sonnet. Read CLAUDE.md and docs/HANDOFF.md.
> Run /slice for slice 1: skeleton deploys.
> Done when: the Cloudflare Pages URL shows Home with the placeholder emblem at 375px and 1280px, by day and
> night; the Hebrew stub sets dir="rtl" and mirrors the layout; curl -sI shows the CSP and security headers;
> check.py and CI pass; the PR is open.
> Out of scope: sign-in, backend, AI, real content, service worker.
