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
