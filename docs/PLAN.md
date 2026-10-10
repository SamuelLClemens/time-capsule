# Time Capsule: plan

Working title. Kickoff on 2026-10-09 and 2026-10-10 (Opus). This is the single planning document: the
interview record, the decisions with their reasons, the design tokens and the slice roadmap. When a
slice ships, `/handoff` updates its status here.

## 1. Interview record (verbatim)

**Round 1**
- Project: "a new app"
- Device: "Both equally"
- Offline: "Later, as a planned slice"
- Hosting: "Cloudflare Pages"

**Round 2**
- Purpose:
  > It is an app that helps the user tell their stories
  > For all ages and designed to make it easier for people of all ages share their stories, their histories and their journeys or tales
  > It is like a time capsule for users to be able share about their lives with others or just for themselves to have a record for themselves
  > Users can record or write or (very importantly) be interviewed and then a story is created by ai
  > Meaning that the user writes a story or speaks one or is interviewed and the conversation is long enough that the users stories are able to be written from their words.
  > This must work for the elderly as well as a 5 year old so the interface has to be very very simple.
  > The design should be very simple and nothing can be overwhelming to the users
  > The site needs to be able to interview the user at the push of a button from the users end and the process must be smooth and simple and not overwhelming at all
  > the users can also upload pictures and other things to enhance the story
  > At the end the user can choose from different delieverables that they might want their stories to be in the form of so as an example, the user is interviewed and the stories are written and they add photos now they can choose to have that all developed into a graphic novel for their teen child to read or a comic book or a novel or a ...
  > the idea is to help people create a volume of work of their live stories and then be able to share that in a lot of ways so it can be as interesting and engaging as possible for the people that love them
  > a way to share your life story with people to leave after you are gone, or to share your travel adventures with friends and other family or to share your summer vacation with the other kids in your daycare, for all ages and for all people
- Users: "the public but I think the user needs to log in to have a place to store all this information about then in a secure and safe way but also in a way that they can have hundreds of stories and pictures that are theirs"
- Content: "the info comes from users but an example to show them how it works would be good too and a tutorial, it needs to be suitable for the most tech illiterate people out there." and "People enter it"
- User data: "On the device (Recommended)" (superseded in round 3)

**Round 3**
- Storage: "Sign-in + private cloud (Recommended)"
- Audience: "Anyone, publicly"
- Feel: "1 but nastagic and should make you feel like home and maybe as you use it and it learns about you it starts to change the way it looks to make you feel more confortable all the time" ("1" is "Warm and calm")
- Name: "3 for now, but we need to come up with a name that is also an available domain" ("3" is "Time Capsule")

**Plan review 1:** "design should be very nostalgic and like the retro nasa poster from mekonging"

**Plan review 2:**
> needs to work in several languages and the user needs to be able to record and have it come out as text and write and have it be read to them
> needs to be fully accessable for the elderly
> young user can use it as a journal with pictures
> the feature of the app recording your location can be useful for the users who are using it to record their trip in real time with photos
> Basically in the end the app wants to be able to enable the user to document anything the user wants and uses all the ways it can to make that easier for the user and in the end the app produces many different kinds of nicely organized deliverables like a photobook organizer with text, travel book, birth journey, autobiography, vinyets in the key of life, graphic novel, comic book, childrens book, chapter book, etc

**Round 4**
- Languages: "Hebrew, Spanish, English, Russian, Chinese, German, French, and any other major language I am missing."
- Illustrated formats: "Right after launch (Recommended)"
- Children: "Profiles under a parent (Recommended)"
- Costs: "Free with monthly limits (Recommended)"

**Defaults stated in chat, not contested**
- The first end-to-end flow: one button, a spoken AI interview, a written story.
- Location is opt-in and private, and stays out of shared keepsakes unless the person adds it.
- A web app cannot trace a route while the phone is locked; that needs a phone app later.

**After the kickoff (2026-10-10)**
- Type checking: "JSDoc + tsc in CI (Recommended)", chosen over TypeScript files for the server and over no
  type checking.

## 2. Goals and non-goals

**v1 goals (public launch at slice 22)**
- Anyone can document anything by AI interview, speech, writing, photos and optional location.
- Every screen is usable by an elderly person and by a five-year-old with a parent: large, calm, spoken.
- Stories are written in the person's own words, never invented.
- Collections become keepsakes in the launch formats (section 6), as PDFs and online books.
- 11 UI languages; stories in any language the AI and the device support.
- Private by default; free with monthly allowances.

**Not in v1**
- Illustrated formats (graphic novel, comic book, illustrated children's book): right after launch.
- Paid plans, printed books, audiobook keepsakes, a phone app, background route tracking.
- More UI languages than the 11.
- AI photo descriptions, unless the legal review allows them. Face recognition: never.

## 3. Product shape
- **Capture, then entries, collections and keepsakes.**
  - An *entry* holds text, a transcript, voice clips, photos, a date, optional location and a language.
  - A *collection* groups entries: a life story, a trip, a journal, a birth journey or a custom one.
  - A *keepsake* is a format applied to a collection.
- **Accounts and profiles:** one sign-in per adult. A parent adds child profiles with no email or
  password. Kid mode is picture-first with spoken prompts; it has no sharing or location unless the parent
  allows it.
- **Screens, one module each:**
  - Home: the emblem button, which opens Talk with me / Speak / Write / Photos.
  - Entry editor and Interview.
  - Collections, with a timeline and a trip map.
  - Keepsake maker and Reader.
  - Profile and settings: language, text size, voice, look, family, privacy, export and delete.
  - Help and tutorial.
- **Keepsake formats are data:** each is a JSON definition (inputs, page templates, writing style, length).

## 4. Architecture decisions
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

## 5. Data
- **Sources:** everything is entered by the people using the app. The app ships only its own content:
  UI strings, keepsake format definitions, a fictional example collection and the tutorial. No external
  datasets, so no data licences.
- **AI processors:** Anthropic (Claude API: interview, writing, translation) and Cloudflare (hosting,
  storage, Workers AI speech-to-text). Both are on the legal review list (section 14).
- **D1 sketch** (created table by table as slices need them):

```sql
users(id, email, provider, provider_sub, locale, created_at)
sessions(token_hash, user_id, created_at, expires_at)
profiles(id, user_id, kind /* adult | child */, name, birth_year, locale, theme_json, created_at)
collections(id, profile_id, type /* life_story | trip | journal | birth_journey | custom */, title, created_at)
entries(id, profile_id, collection_id, kind /* written | spoken | interview | photo */, occurred_at, text,
        language, lat, lng, place, created_at, updated_at)
media(id, profile_id, entry_id, kind /* photo | audio */, r2_key, bytes, width, height, duration_s,
      taken_at, lat, lng)
interviews(id, profile_id, collection_id, language, status, created_at)
turns(id, interview_id, role /* ai | person */, text, media_id, created_at)
keepsakes(id, profile_id, collection_id, format, language, status, pages_json, pdf_key, created_at)
shares(token_hash, keepsake_id, include_location, expires_at, revoked_at)
usage(user_id, month, interview_s, voice_s, ai_in_tokens, ai_out_tokens, keepsakes, storage_bytes)
```

- **R2 layout:** `p/<profileId>/photos/<uuid>.jpg`, `p/<profileId>/audio/<uuid>.<ext>`,
  `p/<profileId>/keepsakes/<uuid>.pdf`. The bucket is never public.

## 6. Keepsake formats
| Format | What it is | When |
|---|---|---|
| Photobook | Photos organised by date, place and event, with captions in the person's words | Launch (slice 14) |
| Autobiography | Life chapters from interviews and entries | Launch (slice 14) |
| Travel book | Trip map, day pages, photos and notes | Launch (slice 15) |
| Birth journey | From pregnancy to the first year, guided by prompts | Launch (slice 15) |
| Vignettes | Short moments "in the key of life" | Launch (slice 15) |
| Chapter book | A story in chapters for older children | Launch (slice 15) |
| Children's book | The family's photos, simple words, large type | Launch (slice 15) |
| Letter | A letter to a loved one, for now or for later | Launch (slice 15) |
| Journal book | A child's or adult's journal, compiled | Launch (slice 15) |
| Graphic novel, comic book, illustrated children's book | AI-drawn pictures | Right after launch, after the drawing trial |

Any keepsake can be produced in another language than the one it was told in.

## 7. Accessibility commitments (hard requirement)
- WCAG 2.2 AAA wherever it applies: text contrast 7:1, large bold text 4.5:1, graphics 3:1.
- Tap targets 64px or more; no time limits; no gesture-only or drag-only actions; undo instead of
  confirm dialogs; consistent help on every screen.
- Text size adjustable to 200% without breaking layout (all sizes in rem).
- A mic on every text box and a speaker on every text; captions for every spoken question; plain, short
  words in every language.
- Passwordless sign-in, with no puzzles or memory tests.
- Every slice runs axe-core in headless Chrome on its screens at 375px and 1280px: zero serious or
  critical issues. axe-core is vendored under `tools/`, pinned and never shipped.
- VoiceOver walkthroughs in slices 4 and 21.

## 8. Languages
- **At launch (11):** English (reference), Hebrew, Spanish, Russian, Chinese (Simplified), German and
  French as named; Arabic, Portuguese, Japanese and Hindi added as the major languages missing from the
  list. Hebrew and Arabic are right-to-left.
- **After launch:** Traditional Chinese, Italian, Korean, Turkish, Ukrainian and others.
- Stories, dictation and read-aloud work in any language the AI and the device support.
- Each language needs a native-speaker review before launch (a launch gate).

## 9. Design: the retro space-age poster
**Sources:** `/Users/zim/Claude Code/Mekong/DESIGN_SYSTEM.md` and the `retro-poster` tuning in
`/Users/zim/Claude Code/Mekong/tools/style-tiles/round2.json`. The poster image is personal reference
only: never commit, publish or embed it.

**Direction**
- **Grounds:** cream poster paper by day and the navy night poster at night, following the device.
- **Colour roles:** one sun orange is the only action colour; red means danger only.
- **Stripes:** rust, teal, mustard and sage, never orange. Mekong measured the poster's orange stripe at
  dE00 5.3 from the action colour, so it would read as a button.
- **Very nostalgic, so more of the poster than Mekong uses:**
  - the main button is a round emblem (a sun disc in a ring, with the stripe arc behind it and
    four-point stars);
  - a thin inset poster frame on Home and on keepsake covers;
  - stripe bands under headers and on dividers and empty states;
  - poster-style keepsake covers;
  - optional paper grain, never behind body text;
  - a 1970s display face for titles, chosen in slice 3; scripts it lacks fall back to system fonts.
- **Exclusion:** the design never imitates NASA's logotype, insignia or artwork. The app has its own emblem.

**Tokens.** Contrast was measured with the WCAG formula and is compared unrounded. Floors: normal text
7:1, large bold text (24px and up) 4.5:1, graphics 3:1.

| Token | Day: ratio on bg / surface / surface-2 | Night: ratio on bg / surface / surface-2 |
|---|---|---|
| bg · surface · surface-2 | #F3EBDA · #FBF7EE · #EDE3CF | #131A2E · #1C2541 · #243050 |
| ink | #17203A: 13.6 / 15.1 / 12.6 | #F3E8D2: 14.2 / 12.4 / 10.7 |
| ink-soft | #404961: 7.6 / 8.4 / 7.0 | #C2BEB4: 9.3 / 8.1 / 7.0 |
| accent text | #86350B: 7.0 / 7.8 | #FF965E: 8.1 / 7.0 |
| teal text | #0C5754: 7.1 / 7.8 | #51C2BE: 8.1 / 7.1 |
| danger text | #9B0E33: 7.1 / 7.8 | #FF90A0: 8.0 / 7.0 |
| action fill / label (large bold only) | #E8632A / #17203A: 4.79 | #E8632A / #131A2E: 5.14 |
| danger fill / label | #B0103A / #FFFFFF: 7.04 | #FF6B81 / #1F0705: 7.03 |
| border-strong · hairline | #6E7488 (4.35 on surface) · #DDD1B9 | #8A93AE (4.94) · #34405E |
| sun graphic · star | #E05C24 (3.09) · #8F6400 (4.44) | #E8632A (5.14) · #F2B544 (9.44) |
| stripes rust · teal · mustard · sage | #92452B · #006E79 · #AC7C19 · #6C8C5D (3.1 to 5.7) | #D89683 · #40A8AF · #F5C26F · #95A430 (6.1 to 10.6) |

- Coloured text sits on bg or surface only.
- Four text shades were deepened or lightened from Mekong's AA values to reach 7:1; the grounds, fills
  and stripes are Mekong's own.

**Type, space and shape**
- **Type:** the UI uses the system-ui stack; stories use "Iowan Old Style", Palatino, Georgia, serif,
  with system fallbacks per script. Sizes are 1.125 / 1.25 (body) / 1.5 / 2 / 2.5 rem (18 / 20 / 24 / 32
  / 40 px). Line-height is 1.5 (headings 1.2); the story measure is 34em.
- **Space:** 4, 8, 12, 16, 24, 32, 48, 64 px, expressed in rem.
- **Shape:** radius 8 / 16 / 24 px and pill; tap targets 64px or more; the emblem 160px or more across on
  a phone.
- **Breakpoints:** 768px and 1024px.
- **Motion and focus:** 200ms, none under reduced motion; the focus ring is 4px of ink at a 3px offset.

## 10. Security and privacy baseline
- No secrets, tokens, keys or personal data in the repo, the page, logs, commits or chat. The secrets
  guard scans every non-ignored file before each commit and in CI.
- HttpOnly, Secure, SameSite=Lax session cookie; session tokens stored hashed; Origin check on writes.
- A strict CSP in `site/_headers` (`default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`),
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, a Permissions-Policy that allows
  only the microphone, camera and geolocation the app uses, and HSTS.
- Authorization tests (user A against user B, a parent against another parent's children) grow with every
  slice that adds an endpoint.
- No personal data in logs. The local test sign-in bypass works only on localhost with a flag in `.dev.vars`.

## 11. Guards (`scripts/check.py`, pre-commit hook and CI)
- **parse:** `site/js` and `functions`. The parser self-tests on a known-good and a known-bad module
  first. Node parses a temporary `.mjs` copy; macOS uses `jsc -m`.
- **size:** a 1,500-line ceiling for JS and CSS; `site/js/app.js` 300 lines max.
- **secrets:** key patterns in tracked and untracked-but-not-ignored files; `.dev.vars`, `.env*`, `*.pem`
  and `*.key` are refused. A reviewed false positive carries `check:allow-secret` and a reason on its line.
- **rtl:** physical CSS directions fail; `/* rtl-ok */` only for print page geometry.
- **i18n:** every language file has exactly the keys of `en.json`.
- **manifest:** `site/asset-manifest.json` matches the file hashes (from slice 18).
- **Later:** a contrast guard in slice 4 (ported from Mekong's `scripts/check-contrast.py`).
- **types (slice 5):** `tsc --noEmit` for each config. It fails when a config exists but `tsc` is missing, so
  CI runs `npm ci` first and each clone runs it once.
- **Proven at kickoff:** clean pass on the empty project; five planted faults (syntax error, 1,501-line
  file, 301-line router, fake key, `margin-left`, missing translation key) each failed, while a
  commented-out rule and an `rtl-ok` print rule did not.

## 12. Slice roadmap
Each slice is one Sonnet session: `/slice`, build on `feat/<slice>`, verify at 375px and 1280px, PR,
`/handoff`. "You do" marks steps only the owner can take (accounts, purchases, secrets).

### Foundation
**1. Skeleton deploys.** Status: next.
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

**2. Name and domain.** Movable; blocks nothing before launch. Status: research done
(`docs/NAMING.md`, `scripts/domain-check.py`, 2026-10-10); waiting for your choice, the trademark check and
the registration. Competitors: `docs/COMPETITORS.md`.
- **Goal:** a final name with an available domain.
- **Files:** `scripts/domain-check.py` (registry RDAP lookups), `docs/NAMING.md`, app name in
  `site/data/i18n/*.json` and `site/index.html`.
- **You do:** choose the name; register the domain (for example through Cloudflare Registrar).
- **Done when:** the shortlist has dated RDAP results; the site loads on `https://<domain>`.
- **Verify:** RDAP output kept in `docs/NAMING.md`; `curl -sI https://<domain>`.

**3. Style gate.**
- **Goal:** you choose how strong the poster look is.
- **Files:** `tools/style-gate/` (gallery page and capture script), `docs/DESIGN.md`.
- **Done when:** a gallery shows three intensities on Home and a story page, at 375 and 1280, day and
  night, with titles in every launch script:
  - A: stripes only;
  - B: stripes, emblem, frame and stars;
  - C: the full poster, with grain and a 1970s display face.

  Two or three display faces are measured (width, glyph coverage per script, legibility at 20px), and
  you pick.
- **Verify:** contact sheet via CDP; measured numbers in `docs/DESIGN.md`. The gallery is private.

**4. Design system and accessibility base.**
- **Goal:** the chosen look as reusable tokens and components, with accessibility measured.
- **Files:** `site/css/tokens.css`, `site/css/components.css`, `site/js/lib/ui.js`,
  `site/js/lib/textsize.js`, `site/js/screens/gallery.js` (development only), the contrast guard in
  `scripts/check.py`, `tools/axe/` (pinned), `tools/a11y.py`. The components are the emblem, stripe arc,
  frame, stars, card, field with a mic slot, speaker button and record states.
- **Done when:** every component renders at 375 and 1280, day and night, at 100% and 200% text size
  without overlap; the contrast guard passes; axe shows zero serious or critical issues; VoiceOver reads
  every component sensibly.
- **Verify:** CDP screenshots, contrast numbers, axe summary, VoiceOver notes.

**5. Backend foundations.**
- **Goal:** the server side exists and is testable on localhost.
- **Files:** `package.json` and `package-lock.json` (wrangler and typescript pinned, development only),
  `wrangler.toml` (`pages_build_output_dir = "site"`; D1 `DB`, R2 `MEDIA`, `AI`), `migrations/0001_init.sql`,
  `functions/api/health.js`, `functions/_lib/db.js`, `.dev.vars.example`, `.claude/launch.json`, `tsconfig.json`
  (browser types for `site/js`), `functions/tsconfig.json` (Workers types), the types guard in `scripts/check.py`,
  `npm ci` in `.github/workflows/guards.yml`.
- **You do:** decide the data location first (section 15); install Node LTS from nodejs.org; run
  `npx wrangler login`.
- **Done when:** `/api/health` returns ok for the database and the bucket on localhost and on the preview URL;
  `tsc --noEmit` passes for `site/js` and `functions/` in check.py and CI, and a planted type error fails it.
- **Verify:** curl both; check.py, including the planted type error; CI.

**6. Sign-in and profiles.**
- **Goal:** people sign in without passwords and see only their own data.
- **Files:** `functions/api/auth/[[path]].js`, `functions/_lib/session.js`, `functions/_lib/auth.js`,
  `functions/api/me.js`, `migrations/0002_sessions.sql`, `site/js/screens/signin.js`,
  `scripts/test_api.py`.
- **Decision:** the provider, by a source-linked comparison (free tier, email code, Google, Apple, hosted
  page, data region, accessibility of the hosted page).
- **You do:** create the provider account and store its secret in Cloudflare.
- **Done when:** you sign in with an email code on a phone and on desktop; a non-allowlisted email is
  refused; `/api/me` is 401 when signed out; user A gets 404 for user B's profile.
- **Verify:** `test_api.py` output; CDP screenshots; axe.

### Capture
**7. Entries.**
- **Goal:** write, date, edit and delete entries; see them on a Today timeline.
- **Files:** `migrations/0003_entries.sql`, `functions/api/entries/`, `functions/api/collections/`,
  `site/js/screens/home.js`, `entry.js`, `timeline.js`, `site/js/lib/api.js`, `site/js/lib/store.js`.
- **Done when:** an entry written on a phone appears on desktop; edit and delete (with undo) work; a
  default "My story" collection exists.
- **Verify:** CDP flows; ownership tests extended; axe.

**8. Voice both ways.**
- **Goal:** speak into any text box and hear any text read aloud.
- **Files:** `site/js/lib/voice.js`, `site/js/lib/speak.js`, `functions/api/transcribe.js`,
  `functions/api/media/`, `migrations/0004_media.sql`.
- **Decision:** the speech-to-text and read-aloud engines, by a listening test with you.
- **Done when:** you dictate an entry in English and one other language on a real phone; read-aloud plays
  in three languages; a clip survives a dropped connection and uploads later.
- **Verify:** headless Chrome with a fake-microphone WAV file; your phone test; R2 listing.

**9. Photos.**
- **Goal:** add photos privately, with dates and optional places.
- **Files:** `site/js/lib/photos.js` (resize, EXIF read and strip), `site/js/screens/entry.js`,
  `functions/api/media/`.
- **Done when:** three phone photos appear on desktop with their dates; location is stored only after
  consent; a stored copy has no EXIF; a photo URL returns 401 signed out and 404 for another user.
- **Verify:** EXIF check of the stored copy; curl; CDP screenshots.

**10. Interview.**
- **Goal:** "Talk with me", a warm AI interview, one question at a time.
- **Files:** `functions/api/interview.js` (streaming), `functions/_prompts/interviewer.js`,
  `functions/_lib/quota.js`, `migrations/0005_interviews.sql`, `site/js/screens/interview.js`.
- **First:** load the claude-api skill (models, streaming, prompt caching).
- **Done when:**
  - a six-turn spoken or typed interview works in English and one other language;
  - questions are spoken with captions;
  - a reload resumes the interview;
  - a photo can start an interview;
  - the allowance message appears when the limit is exceeded;
  - no key appears anywhere in the client.
- **Verify:** CDP flow with a fake microphone; grep of the deployed files; allowance test.

**11. Story writer.**
- **Goal:** entries and interviews become a story in the person's own words.
- **Files:** `functions/api/write.js`, `functions/_prompts/writer.js`, `site/js/screens/story.js`.
- **Done when:** the example interview becomes a story that keeps the person's phrases; uncertain details
  show as questions; edits persist; read-aloud plays the story.
- **Verify:** phrase-retention count on the example; CDP screenshots; axe.

**12. Collections and trips.**
- **Goal:** organise entries into collections and record a trip as it happens.
- **Files:** `site/js/screens/collections.js`, `collection.js`, `trip.js`, `site/js/lib/geo.js`,
  `site/js/vendor/` (map library, pinned), and a self-hosted basemap.
- **Done when:** the trip's "Now" button adds a photo or note with time and place; the map shows five
  points at 375 and 1280; with location off, no coordinates are stored.
- **Verify:** CDP geolocation override; database query; screenshots.

**13. Family and kid mode.**
- **Goal:** a child keeps a picture journal under a parent's account.
- **Files:** `migrations/0006_profiles_kids.sql`, `site/js/screens/family.js`, `kid.js`,
  `functions/api/profiles/`.
- **Done when:** a parent adds a child profile; the child journals three entries with photos and spoken
  prompts; the child cannot reach settings, sharing or location; another parent cannot see the child.
- **Verify:** `test_api.py`; CDP screenshots of kid mode; axe.

### Keepsakes
**14. Keepsake engine.**
- **Goal:** the first keepsakes: Photobook and Autobiography.
- **Files:** `site/data/formats/photobook.json`, `autobiography.json`, `site/js/screens/keepsake.js`,
  `reader.js`, `site/js/lib/pages.js`, `site/css/print.css`, `functions/api/keepsakes/`,
  `migrations/0007_keepsakes.sql`.
- **Decision:** the PDF method (browser print or Cloudflare Browser Rendering).
- **Done when:** both formats render from the example collection with poster-style covers; the reader
  reads aloud; a PDF downloads and looks right at A5 and Letter.
- **Verify:** PDF page images; CDP screenshots; axe on the reader.

**15. More formats.**
- **Goal:** the remaining launch formats, and keepsakes in another language.
- **Files:** `site/data/formats/` (travel-book, birth-journey, vignettes, chapter-book,
  childrens-book, letter, journal-book) and their templates.
- **Done when:** each format renders from example data; the travel book shows map pages; one keepsake is
  produced in a second language.
- **Verify:** contact sheet of first pages per format; PDF checks.

### Reach and resilience
**16. Translations.**
- **Goal:** all 11 launch languages ready for native review.
- **Files:** `site/data/i18n/` (en, he, es, ru, zh-Hans, de, fr, ar, pt, ja, hi), `docs/TRANSLATION.md`.
- **Done when:** every screen renders in each language at 375; Hebrew and Arabic mirror correctly; dates
  and numbers use `Intl`; the parity guard is green; a reviewer is named for each language.
- **Verify:** screenshot sheet per language; parity guard; axe on a sample per language.

**17. Example and tutorial.**
- **Goal:** a first-time user understands the app without help.
- **Files:** `site/data/example/` (fictional), `site/js/screens/tutorial.js`, `help.js`.
- **Done when:** a fresh profile reaches the first interview question in two taps or fewer; the tutorial
  reads itself aloud; the example collection opens with its keepsake.
- **Verify:** tap count measured over CDP; screenshots; axe.

**18. Offline and install.**
- **Files:** `site/sw.js`, `site/manifest.webmanifest`, `site/icons/`, `scripts/build-manifest.py`,
  `site/js/lib/store.js` (queue).
- **Done when:** the app installs on a phone home screen; offline, the shell loads and an entry with a
  photo and a clip queues, then syncs on reconnect; a deploy does not delete cached media.
- **Verify:** CDP offline emulation; manifest guard; cache names listed.

**19. Sharing.**
- **Files:** `migrations/0008_shares.sql`, `functions/api/shares/`, `functions/s/[token].js`,
  `site/js/screens/share.js`.
- **Done when:** a link opens a keepsake signed out on another device; location is absent unless added;
  revoking returns 404.
- **Verify:** curl; CDP; database.

**20. Feels like home.** Can move to after launch.
- **Files:** `site/js/lib/theme.js`, `functions/api/theme.js`, `functions/_prompts/theme.js`.
- **Done when:** two test profiles with different stories get different, contrast-valid poster
  variations; "classic poster" restores the default in one tap; layout and controls do not move.
- **Verify:** contrast numbers; screenshots; computed-style digest of positions.

### Launch
**21. Launch readiness.**
- **Files:** `functions/api/export.js`, `functions/api/account.js`, `functions/_lib/quota.js`,
  `scripts/test_api.py`, `docs/LAUNCH.md`.
- **Done when:**
  - the export is a zip with all text, photos and clips;
  - deletion removes the D1 rows and R2 objects (checked by query);
  - the allowances and the budget cap trip gracefully;
  - sampled logs hold no personal data;
  - a full VoiceOver walkthrough passes, and axe shows zero serious or critical issues on every screen.
- **Verify:** zip listing; counts before and after; log sample; audit notes.

**22. Public launch.**
- **Done when:**
  - the legal and translation sign-offs are recorded;
  - privacy and terms pages exist in every language;
  - bot protection is on, the allowlist is off and upload safety scanning is on;
  - `/security-review` is clean, or its findings are fixed;
  - a new user signs up on the public domain on a phone.
- **Verify:** dated checklist in `docs/LAUNCH.md`; `curl -sI` headers; screenshots.

## 13. After launch
- A drawing trial (consistent characters, cost per book, privacy of children's photos), then graphic
  novels, comic books and illustrated children's books.
- Paid plans; an audiobook keepsake; printed books; a phone app for background trip tracking; more
  languages; opt-in AI photo descriptions if the legal review allows them.

## 14. Legal review (launch gate)
Route these topics to the organization's legal contacts (named in the kickoff conversation). This plan
lists topics only and gives no legal advice.
- Children's profiles and parental consent.
- Children's and adults' location data.
- Voice recordings and photos, including third parties.
- AI processors (Anthropic, Cloudflare), and the AI provider's supported regions compared with where users live.
- Data location: needed before slice 5 creates the database.
- Privacy policy, terms of service, and export and deletion duties.
- Accessibility obligations in launch countries.
- Handling disclosures of harm during interviews.
- Duties to report illegal content in uploads.
- Product name and domain trademark ("Time Capsule" was an Apple product name).

## 15. Open decisions
| # | Decision | Needed by | Recommended |
|---|---|---|---|
| 1 | Data location for the database and media (one region, for example the EU, or automatic) | Slice 5 | Ask the legal contacts now; automatic if they set no requirement |
| 2 | Final name and domain | Slice 22 (sooner is better) | Run slice 2 early; it blocks nothing |
| 3 | Poster intensity and display face | Slice 4 | Decided at the slice 3 gallery |
| 4 | Sign-in provider | Slice 6 | Source-linked comparison in slice 6 |
| 5 | Speech-to-text and read-aloud engines | Slice 8 | Listening test in slice 8 |
| 6 | PDF method | Slice 14 | Compared in slice 14 |
