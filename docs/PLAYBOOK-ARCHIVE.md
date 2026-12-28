# Playbook archive: Time Capsule (be4now)

Read on demand only. Text moved out of `PLAYBOOK.md` on 2026-12-27. Each rule below has its home in `CLAUDE.md`
or the global rules, or is replaced by a shorter version in the playbook. Nothing here is withdrawn.

## How to use it
- Start: it is already in context. Follow section 1, then the read map (section 2). Do not explore.
- During: the same turn the owner states an idea, decision or rule, write it down (section 9).
- A trap hit twice, or a command that took trial and error: one dated line in section 7.
- End: `/handoff` lists what changed in this file. The owner has the final say on every decision.

- The parent folder is the Nomadic Almanac repo: never run git for this project from the parent.
- Start a geolocation watch only when permission is already 'granted' or after a tap.
- The service worker keeps media in its own cache that a deploy never deletes (slice 18).
- Scripts are Python 3.9: no 3.10+ syntax. No Homebrew on this Mac. Markdown files stay at or under 12,000 bytes.
  - 2026-12-08: live database rule above. 2026-12-08: B4-WRITER, "Writer decides" (`docs/plan/decisions.md`).
  - 2026-12-04: Claude squash-merges its own PR once CI is green.
  - The poster reference image is personal: never commit, publish or embed it.

## Longer wording replaced the same day

Loaded every session through `@docs/PLAYBOOK.md` in `CLAUDE.md`. It is this project's working
tool: follow it, and add to it. Max 100 lines; move detail into a `docs/` file and link it.

1. Open the session in `~/Claude Code/time-capsule`, not the parent (the parent is another repo).
2. Read plan limits. Read `docs/HANDOFF.md`, then only the slice row in `docs/PLAN.md` and its file.
3. `git fetch`, `git branch --show-current`, `git status`. Branch `feat/<slice>`, never `main`.

- Privacy: `docs/privacy-design.md`. Rollback: `docs/ROLLBACK.md`. Owner actions: `docs/OWNER-STEPS.md`.
- Skip: `docs/research/`, `docs/audit-*`, `docs/DESIGN-MASTER*.md`, `docs/audit-shots/`, `node_modules/`.

Slices 1 to 4: `preview_start` entry `time-capsule` (port 8460). From slice 5:
`npx wrangler pages dev site --port 8460` (portable Node in `~/Library/Caches/be4now-node/node/bin`; the scripts add it).
The plain static preview sends no `_headers`, so it never exercises the CSP.

- Live database rule: no `wrangler d1 ... --remote`, `d1 execute` or `migrations apply --remote` without the owner's written yes in chat in that same session. One yes covers one migration.

- `.dev.vars` and every secret value: the owner creates and types them. Live database commands: a written yes each time.
- GitHub, Cloudflare, domain and account steps: the owner, one tiny step per message, exact link, field and value table.
- The owner decides everything. Legal, HR or contract points: Claude gives no advice, presents neutral options, and the decision is recorded with its date (section 9).

Run `/handoff`. Put new lessons in section 7, new decisions in section 9, and name each change in
