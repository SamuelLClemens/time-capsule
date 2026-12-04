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

**Status:** built on `feat/backend-foundations` (2026-12-04), except R2. Done: wrangler 4.171.0 and typescript 7.0.2 pinned; `wrangler.toml` with D1 `DB` (database `be4now`, remote migration 0001 applied); `/api/health`; `types` guard (a planted type error fails it) and `npm ci` in CI; dependabot npm. Measured locally: `/api/health` returns `{"ok":true,"db":"ok","bucket":"ok"}` with a simulated local R2. Open: R2 is not enabled on the Cloudflare account (API error 10042), an owner step in the dashboard; then the `MEDIA` binding is added and the preview URL checked. Workers AI binding waits for slice 8.
