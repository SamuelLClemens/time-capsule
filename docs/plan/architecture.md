# Architecture decisions

| Decision | Reason |
|---|---|
| Plain ES modules, no frontend build; `site/js/app.js` router 300 lines max; one module per screen in `site/js/screens/`; helpers in `site/js/lib/` | Kit default; prevents another 13,753-line main.js (Mekong). |
| Web root `site/` is the only folder Cloudflare publishes (deviation from the kit's root layout) | Keeps CLAUDE.md, docs/, scripts/ and migrations/ off the public site. |
| Cloudflare Pages + Pages Functions (`functions/`) + D1 + R2 + Workers AI | One platform, bill and dashboard; the user's hosting choice. Workers static assets is the migration path if Pages limits bite. |
| Claude API only from Functions; key in a Cloudflare secret; prompts take the person's language | No key in the page; allowances enforceable. Slice 10 loads the claude-api skill for current models and prices. |
| Sign-in through a hosted provider page (OIDC authorization code + PKCE), then our own HttpOnly session cookie; email code plus Google and Apple; provider chosen in slice 6 by a source-linked comparison; allowlist until launch | No third-party script on our pages; passwordless suits the elderly; the allowlist contains cost and children's data until legal sign-off. |
| Every Function calls `requireUser()`; every query is scoped to profiles the user owns; R2 is private and media is served only through an ownership check | Private family stories, photos and children's journals. |
| Voice both ways as shared components: a mic on every text box (clip, server speech-to-text, text) and a speaker on every text (on-device speech first, cloud voices as an option); clips saved locally first; engines chosen in slice 8 by a listening test | The user's requirement; recordings are never lost; on-device read-aloud works offline and costs nothing. |
| Photos: read the date and, with consent, the location from EXIF in the browser; store them as private fields; upload a resized copy with EXIF stripped | Trips need location; shared files never leak it. |
| Geolocation only after a tap or an already-granted permission; trip map from entry points on a self-hosted basemap (chosen in slice 12) | Memory note on geolocation re-prompts; the self-hosting rule. |
| The AI writer never invents facts; uncertain details become questions to the person | A memoir must stay true to the person. |
| UI strings in `site/data/i18n/<lang>.json`, fetched lazily; `dir="rtl"` for Hebrew and Arabic; CSS logical properties only; `Intl` for dates and numbers | 11 languages, two right-to-left; retrofitting right-to-left later is expensive. |
| Keepsakes as paged HTML in the poster style, then PDF; the method (browser print or Cloudflare Browser Rendering) chosen in slice 14 | One renderer for screen and print. |
| `site/js/lib/store.js` with a schema version and migrations from v1 (local preferences, offline capture queue in IndexedDB) | Kit default. |
| Offline and install in slice 18: `sw.js` reads `asset-manifest.json`; user media in a separate cache that a deploy never deletes | The user's answer; memory note on release-scoped caches destroying user media. |
| Free monthly allowances (interview and voice minutes, AI writing, keepsakes, storage) plus a global AI budget cap; numbers set in slice 21 from measured beta costs; paid plans after launch | The user's answer; protects against one heavy user or a bot. |
| Tokens split into fixed (type, spacing, radius, tap sizes) and personal (stripe set, emblem symbol, star motif); `theme.js` rejects any personal theme that breaks a contrast floor | Prepares the adaptive "feels like home" look without breaking accessibility. |
| Node LTS installed by the owner at slice 5 (official nodejs.org installer; no Homebrew on this Mac), used only for wrangler and the type checker | Full-stack testing on localhost; the frontend keeps no build step. |
| Types as JSDoc comments in plain `.js` files, checked by `tsc --noEmit` (strict, `checkJs`) from slice 5; a root `tsconfig.json` for `site/js` (browser types) and `functions/tsconfig.json` (Workers types from `wrangler types`), both outside the published folder; `typescript` pinned in `package-lock.json`, development only | Catches wrong value types, misspelt fields and missing null checks, above all in the sign-in and ownership code, with no build step and one language. The owner chose it on 2026-10-10 over `.ts` files for `functions/` and over no checking. |
| Guards in CI from the first commit and as a git pre-commit hook | Kit rule; organization security policy. |
