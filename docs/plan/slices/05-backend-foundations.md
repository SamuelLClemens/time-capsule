# Slice 5: Backend foundations

Issue: [#12](https://github.com/SamuelLClemens/time-capsule/issues/12).

Read also: `docs/plan/architecture.md`, `docs/plan/data.md`, `docs/plan/security.md`, `docs/plan/guards.md`, `docs/plan/decisions.md`.

- **Goal:** the server side exists and is testable on localhost.
- **Files:** `package.json` and `package-lock.json` (wrangler and typescript pinned, development only),
  `wrangler.toml` (`pages_build_output_dir = "site"`; D1 `DB`, R2 `MEDIA`, `AI`), `migrations/0001_init.sql`,
  `functions/api/health.js`, `functions/_lib/db.js`, `.dev.vars.example`, `.claude/launch.json`, `tsconfig.json`
  (browser types for `site/js`), `functions/tsconfig.json` (Workers types), the types guard in `scripts/check.py`,
  `npm ci` in `.github/workflows/guards.yml`, npm in `.github/dependabot.yml`.
- **You do:** decide the data location first (`docs/plan/decisions.md`); install Node LTS from nodejs.org; run
  `npx wrangler login`.
- **Done when:** `/api/health` returns ok for the database and the bucket on localhost and on the preview URL;
  `tsc --noEmit` passes for `site/js` and `functions/` in check.py and CI, and a planted type error fails it.
- **Verify:** curl both; check.py, including the planted type error; CI.
