# Playbook: Time Capsule (be4now)

Loaded every session through `@docs/PLAYBOOK.md` in `CLAUDE.md`. It is this project's working
tool: follow it, and add to it. Max 100 lines; move detail into a `docs/` file and link it.

## How to use it
- Start: it is already in context. Follow section 1, then the read map (section 2). Do not explore.
- During: the same turn the owner states an idea, decision or rule, write it down (section 9).
- A trap hit twice, or a command that took trial and error: one dated line in section 7.
- End: `/handoff` lists what changed in this file. The owner has the final say on every decision.

## 1. Start of session
1. Open the session in `~/Claude Code/time-capsule`, not the parent (the parent is another repo).
2. Model and effort question first (global rule 2). Sonnet builds; Opus for planning and hard bugs.
3. Read plan limits. Read `docs/HANDOFF.md`, then only the slice row in `docs/PLAN.md` and its file.
4. `git fetch`, `git branch --show-current`, `git status`. Branch `feat/<slice>`, never `main`.

## 2. Read map (read only this, skip the rest)
- A slice: its row in `docs/PLAN.md`, `docs/plan/slices/<slice>.md`, and only the parts its "Read also" line names.
- Map of every doc, one line each: `docs/README.md`. Grep a section before opening a whole file.
- Look and tokens: `docs/plan/design.md`. Interviewer rules: `docs/plan/interviewing.md`. Story edits: `docs/plan/editing.md`.
- Architecture and migrations: `docs/plan/architecture.md`. Decisions: `docs/plan/decisions.md`.
- Privacy: `docs/privacy-design.md`. Rollback: `docs/ROLLBACK.md`. Owner actions: `docs/OWNER-STEPS.md`.
- Skip: `docs/research/`, `docs/audit-*`, `docs/DESIGN-MASTER*.md`, `docs/audit-shots/`, `node_modules/`.

## 3. Run it locally
Slices 1 to 4: `preview_start` entry `time-capsule` (port 8460). From slice 5:
`npx wrangler pages dev site --port 8460` (portable Node in `~/Library/Caches/be4now-node/node/bin`; the scripts add it).
The plain static preview sends no `_headers`, so it never exercises the CSP.

## 4. Before any push (local, in this order)
1. `python3 scripts/check.py` (parse, size, secrets, rtl, i18n, manifest, docs, types). It is also the pre-commit hook.
2. `python3 scripts/test_migrations.py` when a migration changed.
3. `python3 -I scripts/screens/axe_test.py`: zero violations on every screen.
4. Parse-check edited JS: `jsc -m FILE`. Grep the diff for the em dash character.
5. Real screen at 375 px and 1280 px, day and night (headless Chrome over CDP, driver `~/Library/Caches/nomadic-audit/cdp.py`, sandbox off).

## 5. Release or deploy
- Cloudflare Pages deploys every push (`main` is production, other branches are previews). Public name: www.be4now.com.
- Read-only live check: `python3 scripts/live_check.py www.be4now.com`.
- Live database rule: no `wrangler d1 ... --remote`, `d1 execute` or `migrations apply --remote` without the owner's written yes in chat in that same session. One yes covers one migration.

## 6. Push, PR, merge
1. One push per finished slice (global rule 5b). The PR says `Closes #<slice issue>`.
2. PR green and mergeable (`git fetch`, `gh pr view`; a PR with no CI run is not green).
3. Squash only: `gh pr merge N --squash --delete-branch`. `.githooks/pre-push` refuses pushes to `main`.
4. `git checkout main && git pull --ff-only && git fetch -p`; delete merged local branches. No AI-attribution lines.

## 7. Traps and lessons (dated, newest last)
- Entries before 2026-12-19 are undated.
- The parent folder is the Nomadic Almanac repo: never run git for this project from the parent.
- Start a geolocation watch only when permission is already 'granted' or after a tap.
- The service worker keeps media in its own cache that a deploy never deletes (slice 18).
- 2026-12-20: the types guard now FAILS when `node_modules/.bin/tsc` is missing (run `npm ci`; `BE4NOW_SKIP_TYPES=1` is a visible local opt-out, never in CI). The limiter fails closed on `auth` (503), open elsewhere. Provider and region facts: `docs/ai-provider-facts.md`.
- Scripts are Python 3.9: no 3.10+ syntax. No Homebrew on this Mac. Markdown files stay at or under 12,000 bytes.
- 2026-12-27: a second message in the shared status region replaces the first and may be off screen. Give a field message its own live region beside the field.

## 8. Needs the owner
- `.dev.vars` and every secret value: the owner creates and types them. Live database commands: a written yes each time.
- GitHub, Cloudflare, domain and account steps: the owner, one tiny step per message, exact link, field and value table.
- The owner decides everything. Legal, HR or contract points: Claude gives no advice, presents neutral options, and the decision is recorded with its date (section 9).

## 9. Keep list (never lose anything)
- Backlog: `docs/PLAN.md` plus `docs/plan/ideas.md` and GitHub issues labelled `idea`. Every idea the owner mentions is written
  there in the same turn. An entry leaves only when it ships (note the PR) or the owner drops it in words.
- Decisions (date, decision):
  - 2026-12-25: family first (sell later only if they keep using it); the whole plan, sign-in and saving first
    (`docs/plan/sign-in-and-saving.md`); free tiers only; 3 to 5 family members try it when all is built.
  - 2026-12-19: every project has this playbook; the owner has the final say on every decision (global rules).
  - 2026-12-08: live database rule above. 2026-12-08: B4-WRITER, "Writer decides" (`docs/plan/decisions.md`).
  - 2026-12-04: Claude squash-merges its own PR once CI is green.
  - The poster reference image is personal: never commit, publish or embed it.
  - 2026-12-22: old score and audit files live in the owner's private folder `reports/old-score-files-2026-12-22/be4now/`, not in this repository. A document that names one means that copy. Never commit a new score or audit report here.
  - 2026-12-25 owner: every visual or text change must look made by a human, realistic and impressive: check
    the tool-radar design drawers, have a fresh critic hunt for AI tells, run `unslop` on shipped text
    (the owner's words: `docs/plan/design-update.md`).
- Open threads: none recorded yet.
- 2026-12-25: look for rebuilt screens = seaside (owner pick): boxed small buttons, family photo or plain page, no drawn relatives. Replaces cream poster paper. `docs/plan/design-update.md`.

## 10. End of session
Run `/handoff`. Put new lessons in section 7, new decisions in section 9, and name each change in
the handoff under "Playbook changes".
