# Slice 1: Skeleton deploys

Issue: [#8](https://github.com/SamuelLClemens/time-capsule/issues/8).

Status: merged ([PR #41](https://github.com/SamuelLClemens/time-capsule/pull/41)); the live checks wait for the Cloudflare connection ([#42](https://github.com/SamuelLClemens/time-capsule/issues/42)), which waits for the name.

Read also: `docs/plan/design.md`, `docs/plan/languages.md`, `docs/plan/accessibility.md`, `docs/plan/security.md`.

- **Goal:** the app shell is live on Cloudflare Pages in the poster colours, by day and night, with English
  and a mirrored Hebrew stub.
- **Files:** `site/index.html`, `site/_headers`, `site/css/tokens.css`, `site/css/app.css`,
  `site/js/app.js`, `site/js/screens/home.js`, `site/js/lib/i18n.js`, `site/data/i18n/en.json`,
  `site/data/i18n/he.json`, `site/icons/`.
- **You do:** in Cloudflare, Workers & Pages, Create, Pages, Connect to Git: pick this repository; leave
  the build command empty; set the output directory to `site` and the production branch to `main`.
- **Done when:** the `*.pages.dev` URL shows Home with a placeholder emblem at 375px and 1280px, day and
  night; Hebrew sets `dir="rtl"` and mirrors the layout; `curl -sI` shows the CSP and security headers;
  the PR preview URL works.
- **Verify:** check.py; CDP screenshots (375 and 1280, day and night, Hebrew at 375); curl; CI green.

## Live checks (2026-12-03, https://www.be4now.com)
- Headers: `curl -sI` shows the CSP (`default-src 'self'`, no third parties), HSTS and `x-robots-tag: noindex`.
- Hebrew (`?lang=he`): `dir="rtl"`, `lang="he"`, the language picker moves to the left side on desktop.
- At 375px in Hebrew: no horizontal overflow (scroll width 375), emblem 192px, main button 64px high.
- Icons: apple-touch-icon, 192, maskable 512, favicon and manifest all return 200 with the right type.
- Not run: day and night views of the live Home at 1280 (seen locally in slice 4), PR preview URL.
