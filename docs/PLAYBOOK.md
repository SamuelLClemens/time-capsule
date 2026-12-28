# Playbook: Time Capsule (be4now)

Max 100 lines and 6 KB. Loaded every session by `CLAUDE.md`: follow it and add to it.

## How to use it
Start from this file and the read map; do not explore. Write a new idea, decision or rule down the same turn (section 9);
a trap hit twice goes in section 7. The owner has the final say. Older detail: `docs/PLAYBOOK-ARCHIVE.md`.

## The project in one minute
- What and for whom: an app for every age to record life stories, trips and picture journals, later turned into
  keepsakes; family first. Live at www.be4now.com; sign-in and AI are off for live users (2026-12-27).
- It succeeds when a person saves a story in their own words and finds it again. Model to learn from: not recorded.
- Parts: `site/` (plain JS screens, drafts on the device) calls `functions/` (Pages Functions), which holds D1,
  R2 and the Claude API.
- Must never break: no lost words or recordings; one person never sees another's data; no story changes without a yes.
- A change here also touches: `site/js/lib/store.js` (every save), `site/sw.js` manifest, all language files.
- Truth: order of work `docs/PLAN.md`, ideas `docs/plan/ideas.md`, faults `docs/plan/open-findings-2026-12-27.md`,
  look `docs/plan/design-update.md`, last session `docs/HANDOFF.md`.

## 1. Start of session
Open the session in this folder. Read `docs/HANDOFF.md`, then only the slice row and file; check branch and status.

## 2. Read map (read only this, skip the rest)
- A slice: its row in `docs/PLAN.md`, `docs/plan/slices/<slice>.md`, and only the parts its "Read also" line names.
- Map of every doc, one line each: `docs/README.md`. Grep a section before opening a whole file.
- Look and tokens: `docs/plan/design.md`. Interviewer rules: `docs/plan/interviewing.md`. Story edits: `docs/plan/editing.md`.
- Architecture and migrations: `docs/plan/architecture.md`. Decisions: `docs/plan/decisions.md`.
- Privacy: `docs/privacy-design.md`. Rollback: `docs/ROLLBACK.md`. Owner actions: `docs/OWNER-STEPS.md`.
- Skip: `docs/research/`, `docs/audit-*`, `docs/DESIGN-MASTER*.md`, `node_modules/`.

## 3. Run it locally
`npx wrangler pages dev site --port 8460`. The plain static preview sends no `_headers`, so it never tests the CSP.

## 4. Before any push (local, in this order)
1. `python3 scripts/check.py` (parse, size, secrets, rtl, i18n, manifest, docs, types). It is also the pre-commit hook.
2. `python3 scripts/test_migrations.py` when a migration changed.
3. `python3 -I scripts/screens/axe_test.py`: zero violations on every screen.
4. Parse-check edited JS: `jsc -m FILE`. Grep the diff for the em dash character.
5. Real screen at 375 px and 1280 px, day and night (headless Chrome over CDP, driver `~/Library/Caches/nomadic-audit/cdp.py`, sandbox off).

## 5. Release or deploy
- Cloudflare Pages deploys every push (`main` is production, other branches are previews). Public name: www.be4now.com.
- Read-only live check: `python3 scripts/live_check.py www.be4now.com`.
- Live database commands: `CLAUDE.md`, "Live database rule".

## 6. Push, PR, merge
1. One push per finished slice (global rule 5b). The PR says `Closes #<slice issue>`.
2. PR green and mergeable (`git fetch`, `gh pr view`; a PR with no CI run is not green).
3. Squash only: `gh pr merge N --squash` (add `--delete-branch` only with no linked worktree). `.githooks/pre-push` refuses pushes to `main`.
4. `git checkout main && git pull --ff-only && git fetch -p`; delete merged local branches. No AI-attribution lines.

## 7. Traps and lessons (dated, newest last)
- Entries before 2026-12-19 are undated.
- 2026-12-20: the types guard now FAILS when `node_modules/.bin/tsc` is missing (run `npm ci`; `BE4NOW_SKIP_TYPES=1` is a visible local opt-out, never in CI). The limiter fails closed on `auth` (503), open elsewhere. Provider and region facts: `docs/ai-provider-facts.md`.
- 2026-12-27: `gh pr merge --delete-branch` removes a linked worktree: merge without it while the worktree is needed.
- 2026-12-27: a timed-out screen test can leave headless Chrome running: check by port before the next run.
- 2026-12-27: a second message in the shared status region replaces the first and may be off screen. Give a field message its own live region beside the field.

## 8. Needs the owner
- Every secret value, live database command and account step. Legal or contract points: neutral options only, record the decision.

## 9. Keep list (never lose anything)
- Backlog: `docs/PLAN.md` plus `docs/plan/ideas.md` and GitHub issues labelled `idea`. Every idea the owner mentions is written
  there in the same turn. An entry leaves only when it ships (note the PR) or the owner drops it in words.
- Decisions (date, decision):
  - 2026-12-25: family first (sell later only if they keep using it); the whole plan, sign-in and saving first
    (`docs/plan/sign-in-and-saving.md`); free tiers only; 3 to 5 family members try it when all is built.
  - 2026-12-19: every project has this playbook; the owner has the final say on every decision (global rules).
  - 2026-12-22: old score and audit files live in the owner's private folder `reports/old-score-files-2026-12-22/be4now/`, not in this repository. A document that names one means that copy. Never commit a new score or audit report here.
  - 2026-12-25 owner: every visual or text change must look made by a human, realistic and impressive: check
    the tool-radar design drawers, have a fresh critic hunt for AI tells, run `unslop` on shipped text
    (the owner's words: `docs/plan/design-update.md`).
- 2026-12-25: look for rebuilt screens = seaside (owner pick): boxed small buttons, family photo or plain page, no drawn relatives. Replaces cream poster paper. `docs/plan/design-update.md`.

## 10. End of session
Run `/handoff`; name each change to this file in `docs/HANDOFF.md` under "Playbook changes".
