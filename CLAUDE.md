# Time Capsule (working title)
@docs/PLAYBOOK.md
An accessible app for every age to document anything (life stories, trips, a child's picture journal) by AI
interview, speech, writing, photos and optional location, then turn it into keepsakes such as books.
Public web app on Cloudflare Pages; phone and desktop are equal targets; 11 UI languages at launch.

## Start every session
- Open the session in this folder (`/Users/zim/Claude Code/time-capsule`), not the parent. The parent is the
  Nomadic Almanac repo, and this file and `.claude/launch.json` only load from here.
- Read this file and `docs/HANDOFF.md`, then the slice's row in `docs/PLAN.md`, its file in `docs/plan/slices/`,
  and only the parts its "Read also" line names. Find a section with grep before opening a whole file, and
  never read all of `docs/`; `docs/README.md` maps every file in one line each.
- One slice per session (`/slice`), then `/handoff`. Sonnet builds; Opus only for planning and hard bugs.

## Stack
- Plain ES modules, no frontend build step, no framework: HTML, CSS and JS served from `site/`.
- Types are JSDoc comments in plain `.js` files, checked by `tsc --noEmit` (strict, `checkJs`) from slice 5.
  No `.ts` files and no build step; `typescript` is a pinned development dependency; its configs stay
  outside `site/`.
- Cloudflare Pages: `site/` is the only published folder; `functions/` is the API (Pages Functions);
  D1 (database), R2 (photos, PDFs), Workers AI. Voice becomes text in the browser; no voice clip is stored. The Claude API is called only from Functions.
- Scripts are Python 3.9 (the macOS system python3): no 3.10+ syntax. There is no Homebrew on this Mac.
- Node is not on the PATH: a portable copy for wrangler and the type checker lives in
  `~/Library/Caches/be4now-node/node/bin` (the scripts add it themselves). `jsc -m FILE` parse-checks one JS file.

## Layout
```text
site/index.html             entry; loads js/app.js
site/js/app.js              router only (300 lines max, guarded)
site/js/screens/<name>.js   one module per screen
site/js/lib/                shared helpers: i18n, store (schema version + migrations), api, voice, ui
site/css/tokens.css         every colour, size, space and radius, day and night; the only place for raw values
site/css/app.css            layout and components (split per screen when it grows)
site/data/                  JSON fetched lazily by the screen that needs it: i18n/<lang>.json, formats/, example/
site/_headers               CSP and security headers (Cloudflare Pages)
functions/api/...           one file per endpoint; functions/_lib/ holds shared server helpers
migrations/                 numbered D1 SQL migrations
scripts/check.py            runs every guard in scripts/guards/ (one module per guard)
scripts/build-manifest.py   asset manifest (offline, slice 18)
docs/README.md              map of the docs, one line per file; every Markdown file stays at or under 12,000 bytes
docs/PLAN.md                slice index;  docs/plan/  the plan in parts, one file per topic and per slice
docs/research/              naming and competitors;  docs/HANDOFF.md  last session to next
```

## Commands
- `python3 scripts/check.py`: parse (with a parser self-test), size, secrets, rtl, i18n, manifest, docs, and
  types from slice 5. It is also the git pre-commit hook (`git config core.hooksPath .githooks`, once per clone)
  and the CI job. To change one guard, read only its module in `scripts/guards/`.
- Preview: slices 1 to 4 preview_start `time-capsule` (port 8460); from slice 5 `npx wrangler pages dev site --port 8460`.
- Live check (read-only, not CI, sandbox off): `python3 scripts/live_check.py www.be4now.com [--json]`; exit 1 on failure.
- Layout and screenshots: headless Chrome over CDP at 375px and 1280px, day and night. Driver (stdlib, outside
  the repo, needs the tool sandbox off): `~/Library/Caches/nomadic-audit/cdp.py`. The in-app Browser pane is
  always hidden: use it for numbers (javascript_tool), never for layout.

## Conventions
- One module per screen. No source file over 1,500 lines (JS and CSS); `app.js` 300 lines max.
- JSDoc on every function (`@param`, `@returns`) and a `@typedef` for every shared shape, from slice 1, so the
  type checker starts clean in slice 5.
- Tokens only: no raw colours, px sizes or inline styles outside `tokens.css`. Sizes in rem.
- Every UI string comes from `site/data/i18n/<lang>.json`; `en.json` is the reference; no hard-coded text.
- CSS logical properties only (`margin-inline-start`, `inset-inline-end`, `text-align: start`).
  `/* rtl-ok */` is allowed only for print page geometry. `dir="rtl"` for Hebrew and Arabic.
- Data is JSON loaded lazily; no data in JS globals.
- Keepsake formats are data (`site/data/formats/<id>.json`); a new format needs no new screen.

## Accessibility floor (hard requirement)
- Contrast, day and night: normal text 7:1, large bold text (24px and up) 4.5:1, graphics and borders 3:1.
- Tap targets 64px or more; the main emblem 160px or more across on a phone. Text size to 200% without breakage.
- One main action per screen; every icon has a text label; no time limits; no gesture-only or drag-only actions;
  undo instead of confirm dialogs; help one tap away; respect reduced motion.
- A mic on every text box (speech becomes text) and a speaker on every text (read aloud). Captions for every
  spoken question. Silence never ends an answer: dictation is tap to start, tap Done; the hands-free
  interview asks "is there more?" after a long pause and moves on only on the person's word or Done.
- axe-core 4.14.1 is vendored in `tools/axe-core/` (pinned by SHA-256, never shipped); `python3 -I scripts/screens/axe_test.py`
  runs it on every screen (CI job `screens`): zero violations.

## Product rules
- Capture, then entries, collections and keepsakes. Entries belong to profiles; a parent owns child profiles.
- Never lose a recording or an answer by accident: save locally first, upload after, retry. "Off the
  record" deletes an answer and its recording when the person asks.
- The AI writer never invents facts; uncertain details become questions to the person. Nothing the AI
  proposes changes a story without the person's yes; every save is a version, and the original transcript
  and recording never change (`docs/plan/editing.md`).
- The interviewer never raises painful topics and never presses; if someone may harm themselves, it stops
  asking and shows where to get help (`docs/plan/interviewing.md`).
- Location is opt-in, stored privately, and left out of shared keepsakes unless the person adds it.
- Kid mode is picture-first with spoken prompts, and has no sharing or location unless the parent allows it.
- A story about another person stays private to its author until that person approves (the parent for a child,
  the circle's keeper for someone who has died); an approval covers one version and can be withdrawn. A
  story told through an answer link stays hidden, from the sender too, until its storyteller approves.
  Circles share only with members. Now "Writer decides" (2026-12-08, `docs/plan/decisions.md`; B4-WRITER).
- The personal "feels like home" look may change the stripes, emblem symbol and stars only: never layout,
  controls or contrast.

## Design: the retro space-age poster
- Cream poster paper by day, the navy night poster at night (follows the device). Tokens: `docs/plan/design.md`. (Replaced 2026-12-25 by the seaside pick, `docs/plan/design-update.md`, for rebuilt screens.)
- One sun orange (#E8632A) is the only action colour; red means danger only; the stripes are rust, teal,
  mustard and sage, never orange.
- Motifs: the round emblem button with the stripe arc and four-point stars, a thin poster frame, stripe bands.
- Never imitate NASA's logotype, insignia or artwork. The poster reference image is personal: never commit,
  publish or embed it.

## Security and privacy (top priority)
- No secrets, tokens, keys or personal data in the repo, the page, logs, commits or chat. Keys live in
  Cloudflare secrets or `.dev.vars` (gitignored; the owner creates it and types the values).
- Every Function calls `requireUser()`, except the answer-link endpoints, which call `requireAnswerLink()`
  and reach only that one person's interviews and stories. Every query goes through `canAccess`. R2 is
  private and media is served only through an ownership check. Writes check the Origin header.
- Photos: read the date and (with consent) the location in the browser, then upload a resized copy with
  EXIF stripped.
- AI calls only server-side, within monthly allowances and a global budget cap.
- CSP `'self'`: no third-party scripts, fonts or CDNs on our pages; sign-in uses the provider's hosted page.

## Git and GitHub
- `main` is the integration branch; never commit or push to it. Work on `feat/<slice>`; the PR says
  `Closes #<slice issue>`; Claude squash-merges its own PR once CI is green and mergeable (owner rule, 2026-12-04;
  squash is the only method allowed; never bypass a check; a PR with no CI run is not green).
- GitHub Free has no branch rules for private repositories. The safeguards are `.githooks/pre-push` (refuses
  pushes to `main`) and the `main-via-pr` CI job (fails when a commit reaches `main` without a merged PR), plus
  gitleaks over the full history. Upgrade to Pro when the app earns money or a second person gets write access.
- One issue per slice and per open decision. Labels: `slice`, `decision`, `owner-action`, `security`, `idea`.
- Only GitHub-owned actions run, pinned to full SHAs (a repository setting). Dependabot PRs pass the same checks.
- Branches that touch the same lines are stacked, not parallel (prove with `git merge-tree`).
- Stage named files only (never `git add -A`); check `git branch --show-current` and `git status` first.
- No AI-attribution lines in commits or PR bodies (the devops-kit hook rejects them).
- Finished feature branches may be pushed and PRs opened without asking. `git fetch` before any merge claim.

## "Merge and clean" (after every green PR, owner rule 2026-12-04)
1. `git fetch`, then confirm the PR is open, green and mergeable (`gh pr view`).
2. `gh pr merge <n> --squash --delete-branch` with a plain message (no AI-attribution lines).
3. `git checkout main && git pull --ff-only && git fetch -p`.
4. Delete local branches whose PR is merged (`git branch -d`); never touch unmerged ones.
5. Report the merge commit and what was deleted. If checks fail or a merge is blocked, say so and stop.

## Live database rule (owner rule, 2026-12-08)
- Nobody (Claude or a person) runs a database or migration command against the live database (for example
  `wrangler d1 ... --remote`, `d1 execute`, `d1 migrations apply --remote`) without the owner's written yes in
  chat in that same session. A yes for one migration is not a yes for the next. Local and CI databases only.
- `python3 scripts/test_migrations.py` (a CI step) applies every migration to a scratch database. Details and the
  migration list: `docs/plan/architecture.md`.

## Known gotchas
- The parent folder is the Nomadic Almanac repo; this folder is excluded there via its `.git/info/exclude`.
  Never run git for this project from the parent.
- Cloudflare Pages deploys every push (main is production, other branches are previews); the guards run in
  GitHub Actions alongside, not as a deploy gate. Keep `main` green.
- Geolocation: start a watch only when permission is already 'granted' or after a tap (re-prompt trap).
- Service worker (slice 18): media goes in its own cache that a deploy never deletes.
- The static preview (`python3 -m http.server`) sends no `_headers`, so it never exercises the CSP; check CSP-sensitive
  changes on a server that applies `site/_headers` (slice 1 used a scratch one).
