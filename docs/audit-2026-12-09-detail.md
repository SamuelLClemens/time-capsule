# be4now audit 2026-12-09: detail

Part 2 of `AUDIT-2026-12-09.md`. Longer evidence for the re-scored categories, and the goal, files and dependencies of each slice.

## Score 1: evidence for re-scored categories
- 6 (6 to 7): PR 94 added `site/404.html`. `curl` on 2026-12-09: `/no-such-page-xyz` HTTP 404 and `/.well-known/security.txt` HTTP 404 (12-08: 200, soft 404). Home page HTML has 0 analytics beacon matches; the owner turned Web Analytics off on 12-08 (desk A1). Capped at 7 because the console was not read in real Chrome today.
- 7 (8 to 8): `cache-control: public, max-age=0, must-revalidate` on `/` and `/robots.txt` (12-08: `max-age=14400`, F9 closed, desk A2). HSTS is `max-age=31536000` with no `includeSubDomains` (desk A5 says saved, not live). The apex 301 sends no HSTS.
- 8 (6 to 7): PR 92 `ratelimit.js` (10 calls a minute on sign-in routes); PR 102 foreign id answers 404 (`entries.js`), sign-in rotates the session, 7-day idle and 30-day absolute limits (`session.js`, `docs/sessions.md`). F1, F7 and F12 closed in code. The limiter fails open until migration 0004 is on the live database; the edge rule is owner-reported only (desk A3). Open: F13 (public health read), F14 (no guard for `DEV_TEST_SIGNIN`), a free client id still succeeds on POST.
- 9 (4 to 6): PR 93 clears `tc.drafts` and `tc.schema` at sign-out (F6). PR 96 export zip, delete account, delete for good (F5; `account.js`, `entries/[id]/purge.js`). PRs 98 to 101: privacy design, owner answers L1 to L4, hidden privacy, terms and consent drafts. Not live: migrations 0003 and 0004 unapplied. Region unresolved and the sign-in tenant is in the US (legal point, for Omer Hanegbi or Omri Siri). No purge job for soft-deleted stories (HANDOFF).
- 13 (7 to 8): CI runs `check.py` (10 guards), `test_api.py` (which runs `test_oidc.mjs`, `test_session.mjs`, `test_signout.mjs`, `test_ids.mjs`), `test_migrations.py` (PR 90) and gitleaks. Open: no screen tests, no axe-core, no `DEV_TEST_SIGNIN` guard.
- 19 (4 to 5): PR 90 wrote the rule against live database commands without the owner's yes (`CLAUDE.md:135`), the migration list (`architecture.md:48`) and a CI step on a scratch database. PRs 95 and 97: `docs/backup-plan.md`, plan only; nothing created or restored.
- Others unchanged. Biggest gaps: 3 no axe-core; 4 no real phone test; 5 no share cards, sitemap 404; 11 no monitor; 14 region conflict and old approval-first wording in 5 docs; 15 2 of 11 languages; 17 interviewer not started; 18 `CLAUDE.md` at 150 of 150 lines, 9 extra worktrees; 20 owner and counsel steps.

## Slice goals, files and dependencies

| ID | Goal | Files | Depends on |
|---|---|---|---|
| B4-LIVE-DB | Apply migrations 0003 and 0004 to the live database, after the table check done together with the owner. | none (runs `wrangler d1 migrations apply be4now --remote`); record in `docs/plan/architecture.md` migration table | B4-AUTH-EU for sign-in |
| B4-HEALTH | `/api/health` rate limited (group `health`, same limiter) and returns the schema number. | `functions/api/health.js`, `functions/_lib/db.js`, `docs/plan/security.md`; test in `scripts/test_api.py` | none |
| B4-DEVGUARD | New guard that fails when `DEV_TEST_SIGNIN` appears in `wrangler.toml` or any deploy config or workflow. | `scripts/guards/devflag.py`, `scripts/check.py`, `docs/plan/guards.md` | none |
| B4-IDS | Close the residual id probe: server-made ids, or ids scoped to the owner, so a taken id and a free id answer the same. | `functions/_lib/entries.js`, `functions/api/entries/index.js`, `site/js/lib/api.js`, `scripts/test_ids.mjs` | after B4-HEALTH (shared `test_api.py`) |
| B4-HSTS | Send `includeSubDomains` (no preload) from `site/_headers`; document the zone setting for the apex redirect. | `site/_headers`, `docs/csp` or `docs/plan/security.md` | none |
| B4-LIVECHECK | A repeatable live check script: status codes, 8 headers, 404 behaviour, redirects, console errors in headless Chrome with analytics hosts blocked. | `scripts/live_check.py` (new, not in CI) | none |
| B4-PERF | Desktop CLS from 0.079 to under 0.05 and fewer render-blocking CSS files, without touching the CSP line. | `site/index.html`, `site/css/*` | alone on `site/` |
| B4-SCREENS | Headless Chrome screen tests in CI at 375 and 1280 px, day and night, Hebrew mirrored, safe-area insets, plus "typed text survives an update". | `scripts/screens/*`, `.github/workflows/guards.yml` | none |
| B4-AXE | Vendor axe-core under `tools/` (never shipped), run it per screen in the screen tests. | `tools/axe/*`, `scripts/screens/*`, `guards.yml` | after B4-SCREENS |
| B4-PURGE | Job that erases soft-deleted stories older than 30 days and records only id and date of each (backup plan 4b); migration 0005. | `migrations/0005_*.sql`, `functions/_lib/*`, a separate Worker for the schedule (Pages has no timer), `docs/backup-plan.md`, `docs/plan/data.md` | after B4-IDS (`entries.js`) |
| B4-BACKUP-BUILD | Build the second copy: scripted export of the database and files to a locked bucket, weekly check, one restore into a scratch database. | `scripts/backup/*`, `.github/workflows/backup.yml`, `docs/backup-plan.md` | the build runs without owner steps; switching it on needs them |
| B4-PREVIEW-DB | Separate preview database and bucket from production. | `wrangler.toml`, `docs/plan/architecture.md`, `docs/OWNER-STEPS.md` | the owner creates the preview database first |
| B4-MONITOR | Uptime check on `/api/health` with an email alert, and a no-personal-data error count. | `docs/plan/architecture.md`, `docs/OWNER-STEPS.md` (and the health field from B4-HEALTH) | after B4-HEALTH |
| B4-WRITER | "Writer decides" (L3): rewrite the approval-first wording in `product.md`, `data.md`, `editing.md`, `architecture.md`, slice 21; build removal request; call `rotateSession` where privilege changes. | those docs, `functions/*`, screens | after B4-PURGE; stacked with other `site/` work |
| B4-NAME | Name change (L6): shortlist with domain, trademark pre-check links and plain pros and cons; the owner chooses. | `docs/research/naming-2026-12.md`, `docs/plan/decisions.md` | none |
| B4-SHARE | Share-card tags, canonical, sitemap and structured data, still noindex until slice 25. | `site/index.html`, `site/robots.txt`, `site/sitemap.xml` | after B4-NAME (address and name) |
| B4-SECTXT | Real `/.well-known/security.txt` once a contact address exists. | `site/.well-known/security.txt` | a forwarded address |
| B4-AUTH-EU | After the owner creates the EU sign-in tenant and types the values, run the real sign-in end to end on the live site. | `docs/OWNER-STEPS.md` only | B4-LIVE-DB |
| B4-AUTH0-DELETE | Remove the sign-in provider record when an account is deleted (P8 question 3). | `functions/_lib/account.js`, `docs/plan/privacy-draft.md` | B4-AUTH-EU; the provider key typed by the owner |
| B4-REGION | One statement of where data lives (L1); pin or document D1, R2 and the sign-in tenant. | `docs/plan/decisions.md`, `legal-answers.md`, `OWNER-STEPS.md`, `privacy-draft.md` | counsel's answer |
| B4-AI-CONSENT | A yes per use for AI and speech (Q2). | consent screen, `functions/*`, `docs/plan/consent-drafts.md` | Q2 answer |
| B4-ENCRYPT | Own-key encryption of stories (option B). | `functions/_lib/crypto.js`, migration, `docs/privacy-design.md` | Q1 answer |
| B4-VAULT | Sealed vault (option C), after B4-ENCRYPT | Sealed vault (option C), after B4-ENCRYPT | B4-ENCRYPT |
| B4-LANG | 9 missing languages from `en.json`, then native review (slice 16). | `site/data/i18n/*.json`, `site/data/languages.json` | strings stable; alone on `site/` |
| B4-BUILD | Slices 8 to 25 in the recorded order, one session each (`docs/PLAN.md` build order). Slice 8 (voice) waits for the speech engine choice; 10 waits for B4-AI-CONSENT; 21 waits for consent wording | Slices 8 to 25 in the recorded order, one session each (`docs/PLAN.md` build order). Slice 8 (voice) waits for the speech engine choice; 10 waits for B4-AI-CONSENT; 21 waits for consent wording | per slice |
| B4-DOCS | Trim old prompts from `HANDOFF.md`, bring `CLAUDE.md` under 140 lines, map new files, remove dead lines. | `docs/HANDOFF.md`, `CLAUDE.md`, `docs/README.md` | run last in a wave (shared `HANDOFF.md`) |
| B4-PHONE | Real phone test: Home Screen install, safe areas, update with typed text, screen reader. | `docs/plan/accessibility.md` result | after B4-SCREENS |
| B4-USERTEST | First-visit test with 5 real people including an older person and a parent. | `docs/research/usertest-2026-12.md` | needs a usable app (after B4-LIVE-DB and B4-AUTH-EU) |
| B4-LAUNCH | Work the launch list until empty, then run phase C style re-audit. | `docs/AUDIT-*.md` | everything |
