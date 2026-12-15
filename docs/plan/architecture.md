# Architecture decisions

| Decision | Reason |
|---|---|
| Plain ES modules, no frontend build; `site/js/app.js` router 300 lines max; one module per screen in `site/js/screens/`; helpers in `site/js/lib/` | Kit default; prevents another 13,753-line main.js (Mekong). |
| Web root `site/` is the only folder Cloudflare publishes (deviation from the kit's root layout) | Keeps CLAUDE.md, docs/, scripts/ and migrations/ off the public site. |
| Cloudflare Pages + Pages Functions (`functions/`) + D1 + R2 + Workers AI | One platform, bill and dashboard; the user's hosting choice. Workers static assets is the migration path if Pages limits bite. |
| Claude API only from Functions; key in a Cloudflare secret; prompts take the person's language | No key in the page; allowances enforceable. Slice 10 loads the claude-api skill for current models and prices. |
| Sign-in through a hosted provider page (OIDC authorization code + PKCE), then our own HttpOnly session cookie; email code plus Google and Apple; provider chosen in slice 6 by a source-linked comparison; allowlist until launch | No third-party script on our pages; passwordless suits the elderly; the allowlist contains cost and children's data until legal sign-off. |
| Every Function calls `requireUser()`, except the answer-link endpoints, which call `requireAnswerLink()` and reach only that one person's interviews and stories; every query goes through `canAccess`; R2 is private and media is served only through an ownership check | Private family stories, photos and children's journals. |
| Voice both ways as shared components: a mic on every text box (clip, server speech-to-text, text) and a speaker on every text (on-device speech first, cloud voices as an option); clips saved locally first; engines chosen in slice 8 by a listening test | The user's requirement; recordings are never lost; on-device read-aloud works offline and costs nothing. |
| Photos: read the date and, with consent, the location from EXIF in the browser; store them as private fields; upload a resized copy with EXIF stripped | Trips need location; shared files never leak it. |
| Geolocation only after a tap or an already-granted permission; trip map from entry points on a self-hosted basemap (chosen in slice 12) | Memory note on geolocation re-prompts; the self-hosting rule. |
| The AI writer never invents facts; uncertain details become questions to the person. Changes on request and the AI's questions to confirm change nothing without a yes; every save is a version; the original transcript and recording never change | A memoir must stay true to the person, and the person stays in charge of their words. |
| UI strings in `site/data/i18n/<lang>.json`, fetched lazily; `dir="rtl"` for Hebrew and Arabic; CSS logical properties only; `Intl` for dates and numbers | 11 languages, two right-to-left; retrofitting right-to-left later is expensive. |
| Keepsakes as paged HTML in the poster style, then PDF; the method (browser print or Cloudflare Browser Rendering) chosen in slice 14 | One renderer for screen and print. |
| `site/js/lib/store.js` with a schema version and migrations from v1 (local preferences, offline capture queue in IndexedDB) | Kit default. |
| Offline and install in slice 18: `sw.js` reads `asset-manifest.json`; user media in a separate cache that a deploy never deletes | The user's answer; memory note on release-scoped caches destroying user media. |
| Free monthly allowances (interview and voice minutes, AI writing, keepsakes, storage) plus a global AI budget cap; numbers set in slice 24 from measured beta costs; paid plans after launch | The user's answer; protects against one heavy user or a bot. |
| Tokens split into fixed (type, spacing, radius, tap sizes) and personal (stripe set, emblem symbol, star motif); `theme.js` rejects any personal theme that breaks a contrast floor | Prepares the adaptive "feels like home" look without breaking accessibility. |
| Node LTS installed by the owner at slice 5 (a portable nodejs.org archive in `~/Library/Caches/be4now-node`, checksum verified; no Homebrew on this Mac), used only for wrangler and the type checker | Full-stack testing on localhost; the frontend keeps no build step. |
| Types as JSDoc comments in plain `.js` files, checked by `tsc --noEmit` (strict, `checkJs`) from slice 5; a root `tsconfig.json` for `site/js` (browser types) and `functions/tsconfig.json` (Workers types from `wrangler types`), both outside the published folder; `typescript` pinned in `package-lock.json`, development only | Catches wrong value types, misspelt fields and missing null checks, above all in the sign-in and ownership code, with no build step and one language. The owner chose it on 2026-10-10 over `.ts` files for `functions/` and over no checking. |
| Guards in CI from the first commit and as a git pre-commit hook | Kit rule; organization security policy. |
| Circles, people, relationships and approvals arrive as new tables; an entry belongs to one profile, or to one person without an account (sit together, answer links); one access function, `canAccess` (slice 6), decides every read and write | The family and friends slices (20 to 22) need no rewrite of entries or of each endpoint, and queries scoped to a user's profiles never reach another person's stories. |
| Writer decides: a story stays private until its writer shares it; a person in it can ask to have it removed; answer-link stories wait for the storyteller | The owner's choice on 2026-12-08 (L3), replacing the 2026-10-10 approval-first rule. |
| The weekly question goes by email first, from a provider chosen in slice 22, with no tracking pixels | Email reaches people who never open the app, the model Storyworth and Remento are built on. |
| Interview turns are hands-free: pause detection runs on the device, answers go to the server as clips rather than a live stream, and after a long pause the AI asks whether there is more; silence never ends an answer | The owner's choice on 2026-10-11, over tap to answer and a live conversation: no tap per answer, nobody is cut off while thinking, and it works in every modern browser. |
| Answer links let a person without an account answer an interview: a hashed capability token for one person, expiring and revocable; its endpoints call `requireAnswerLink()` | The owner's choice on 2026-10-11, to reach people who will not sign up without opening any other data to them. |

## Migration safety rule (owner rule, 2026-12-08)
Nobody, neither Claude nor a person, runs a database or migration command against the live database without
the owner's written yes in chat, given in that session for that one change. This covers `wrangler d1 migrations
apply be4now --remote`, `wrangler d1 execute ... --remote`, any dashboard console statement, and any script that
reaches the live D1 binding. One yes does not carry over to the next migration or the next session. Work and tests
use local databases only (`--local`, or the scratch database below).

Checks that need no live access: `python3 scripts/test_migrations.py` (CI step "Migrations apply cleanly") applies
`migrations/*.sql` in order to an in-memory SQLite database (D1 is SQLite), fails on any error, on a gap in the
numbering, on a wrong `app_meta.schema` marker, or on a foreign key problem. `scripts/test_api.py` also applies
them locally with wrangler before the authorization tests.

There is no down migration, no staging database and no written backup or restore plan yet (audit 2026-12-08, F2
and F4; backup is slice B4-P3). Each migration only adds tables and sets `app_meta.schema`; none deletes data.

| File | What it does | Live state |
|---|---|---|
| `0001_init.sql` | Creates `app_meta` (key and value) and sets `schema` = 1. | Applied per slice 5 notes ("remote migration 0001 applied"); not re-checked, so unknown, owner check AU2. |
| `0002_sessions.sql` | Creates `users`, `sessions` (hash of the cookie token only), `profiles` and `auth_attempts`; sets `schema` = 2. | Unknown, owner check AU2. |
| `0003_entries.sql` | Creates `collections`, `entries` and `entry_versions` with indexes; sets `schema` = 3. | Unknown, owner check AU2. `docs/HANDOFF.md` says it was not applied on 2026-12-05. |
| `0006_media.sql` | Creates `media` (one row per stored photo; the file is a private R2 object under `p/<profile>/photos/`); sets `schema` = 6. Not applied live: owner's yes needed (0004 and 0005 as well). | Not applied. |

The repository cannot tell which migrations the live database holds. Do not query it to find out: the owner
checks in the dashboard (AU2).

