# Privacy and data design (B4-PRIVACY, 2026-12-08)

Design only: nothing here is built, and no live service, account, database or DNS was touched. The owner's test
(2026-12-08): what is safest and best for the user, with Signal as the model for privacy practice. Facebook and
LinkedIn are not a model for be4now. Every legal point is an owner decision, not reviewed by a lawyer; counsel is
Omer Hanegbi or Omri Siri. Companion files: [privacy-signal.md](privacy-signal.md) (what Signal does, where it does not fit,
recovery leaders, outside helpers) and [privacy-sources.md](privacy-sources.md) (every link). Facts with fewer than 3 independent sources say
ESTIMATED.

## 1. What be4now holds today, and where
"Today" means what the code on `main` (`5737380`) can store. Live sign-in still answers "unavailable", so there
are almost certainly no real users yet (UNKNOWN: the live tables were not read, on purpose).

| Data | Held by | Region as configured | Who can read it in the clear |
|---|---|---|---|
| Account: email, sign-in id, language (`migrations/0001_init.sql`, `users`) | Cloudflare D1 `be4now` | UNKNOWN. `decisions.md` row 1 says automatic placement landed in WEUR: stated in docs, not verified. `wrangler.toml` sets no jurisdiction | The app, the owner, Cloudflare staff with access |
| Sign-in identity (email, Google or Apple link) | Auth0 tenant | UNKNOWN in the repo. Notes outside the repo say the first tenant was made in the US region; an EU tenant is planned (`OWNER-STEPS.md` Part 4) | Auth0 (Okta, a US company) and the owner |
| Sessions (hash of the token only, `0002_sessions.sql`) | D1 | as D1 | Nobody can turn a hash back into a session |
| Profiles: name, birth year, child or adult (`0001_init.sql`) | D1 | as D1 | The app, the owner, Cloudflare |
| Stories: text, date, optional place and coordinates (`0003_entries.sql`, `entries`) | D1 | as D1 | The app, the owner, Cloudflare. Plain text in the database |
| Every version of a story (`entry_versions`) | D1 | as D1 | Same as stories |
| Deleted stories | D1 | as D1 | A soft-deleted story stays readable until purged. B4-P8 (PR 96) added delete for good (`purgeEntry`) and account delete; backup copies follow `backup-plan.md` |
| Drafts not yet sent | The person's browser (`localStorage`, `site/js/lib/store.js:57-79`) | The device | Shown only to the account that wrote them, cleared when it signs out; words written signed out stay until added or deleted (`lib/store.js`) |
| Sign-in rate counts (hash of address and route, `0004_rate_limits.sql`) | D1 | as D1 | Short-lived; the address itself is never stored (`docs/plan/security.md`) |
| Photos, voice clips, PDFs | Planned: R2 bucket `be4now-media` (slices 8, 9, 14) | UNKNOWN. `wrangler.toml` has no `jurisdiction` line, so it is not an EU-pinned bucket unless the dashboard says so (not seen) | Planned: the app, the owner, Cloudflare. No upload code exists yet |
| Email (weekly question) | Planned, slice 22; provider not chosen (decision 7) | UNKNOWN | The provider and the recipient's mail server |
| Speech to text | Planned, slice 8; engine not chosen (decision 5) | UNKNOWN | The engine's operator during each request |
| Smart writing tools | Planned, slices 10 and 11: Anthropic (`docs/plan/data.md`) | US or global only (sources in `privacy-sources.md`) | Anthropic during each request; kept up to 30 days unless a no-retention agreement exists |
| Logs | Cloudflare platform logs; the code writes no personal data to logs (`grep console. functions/`: 0 hits) | UNKNOWN; persistent Workers Logs keep up to 7 days if switched on (state not seen) | Cloudflare and the owner |
| Visitor analytics | Cloudflare Web Analytics may be injected at the edge; the owner decided to switch it off (`OWNER-STEPS.md` Part 1) | UNKNOWN: whether it is off was not verified | Cloudflare |
| Backups | Planned: D1 Time Travel, and a second copy encrypted with `age` before upload (`docs/backup-plan.md`) | Second copy region UNKNOWN (legal point L1) | Only the holder of the private key |

Delete limit (owner, 2026-12-08, "Keep 30 days"): a deleted story leaves the live site at once and every other
copy within 30 days, as a fixed limit for safety copies and for every outside helper that keeps copies. A helper
that cannot promise it is replaced or not used. D1 Time Travel and Anthropic inputs both sit at 30 days, with no
margin (`backup-plan.md` 4b, `privacy-signal.md`).

Cloudflare encrypts D1 and R2 at rest with keys Cloudflare holds. That protects a stolen disk, not a request made
to Cloudflare or to the owner. Our pages load no third-party script, font or tracker (`site/_headers` CSP `'self'`).

## 3. Where stories are kept, and who can read them: four options
"Key" below means the secret that unlocks a person's stories.

**A. Today's setup, hardened.** Stories stay readable on the server. Add: EU-pinned D1 and R2 (both can be pinned
only when created), short log keeping, smart tools and speech only per use.
- Gains: nothing is ever lost to a forgotten key; family sharing, legacy access, the lead feature and keepsake
  printing all work. Loses: Cloudflare, the owner and anyone who can force either of them can read every story.
- Rebuild: a new EU database and bucket while they are empty. Size: 1 slice.
- Smart tools and speech: work on the server, as planned.

**B. Server-side encryption with our own keys.** As A, plus each person's stories, versions and media are
encrypted with that person's own data key; data keys are wrapped by a master key kept as a Cloudflare secret.
- Gains: a leaked database export or backup shows nothing readable; deleting a person's data key erases them
  everywhere at once, backups included. Loses: the same as A in practice. The key sits next to the data, so this
  does NOT protect against Cloudflare, the operator or a legal demand to them. It is not Signal-level.
- Rebuild: a crypto helper, every story read and write, search, export. Size: 2 slices.
- Smart tools and speech: unchanged from A.

**C. B for everyone, plus an optional "sealed vault" with end-to-end encryption (Apple's model).** A person can
switch on a vault for chosen collections. Vault stories are encrypted on the device; the server never holds the key.
Switching on requires a recovery key and at least one recovery contact, as Apple and Bitwarden do.
- Gains: people who want Signal-level privacy get it; everyone else keeps recovery and family features.
- Loses: inside the vault, losing the device, the recovery key and every recovery contact means those stories are
  gone for good. The lead feature, server-side printing and server-side smart tools do not reach vault stories.
- Rebuild: B, then device-side encryption, key backup, recovery contacts, vault sharing by wrapping keys to family
  members. Size: B plus about 5 to 6 slices, with a security review.
- Smart tools and speech: outside the vault as in A. Inside: on the device only (in-browser speech exists; phone-class
  writing models in the browser do not, ESTIMATED), or the person sends one story in the clear for one request.

**D. End-to-end encryption for every story, with recovery (password-manager model).** Every story is encrypted on
the device. Recovery by recovery key, recovery contacts and a legacy contact named in advance.
- Gains: the closest to Signal: the server, the owner and Cloudflare cannot read any story.
- Loses: every person who loses all recovery methods loses every story. The lead feature (one relative's stories
  shape another's interview), the AI that checks a story against others, server keepsake PDFs and server speech
  to text cannot run unless the person opens each story to the server per use. Older users carry the key burden.
- Rebuild: almost every planned slice from 7 on (entries, voice, photos, interview, writer, keepsakes, circles).
  Size: about 8 to 10 slices before launch, ESTIMATED.
- Smart tools and speech: on the device, or opt-in per use; the interviewer that knows your family would need a
  new design.

Technical recommendation (technical only, not legal): C, built as B first and the vault later, because it keeps
families from losing stories while giving a Signal-level choice to those who want it.

## 5. "Writer decides" for stories about another person (decided 2026-12-08, L3)
Rule: a story about another person is private to its writer until the writer shares it. The person in the story
can ask to have it removed. This replaces the approval-first rule of 2026-10-10. Unchanged: a story told through
an answer link stays hidden until its storyteller (the writer) approves; the lead-feature consent stays off by default.

Build slice B4-WRITER (after B4-P8, same code area; nothing built here):
- Docs: `CLAUDE.md` product rules (lines 88 to 89), `docs/plan/product.md` (lines 21 to 25, 40),
  `docs/plan/architecture.md` (row at line 25), `docs/plan/data.md` (replace `approvals` with `removal_requests`,
  line 40, and the access text at line 62), `docs/plan/editing.md` ("Approvals cover one version", lines 29 to 31),
  `docs/plan/slices/21-stories-about-each-other.md` (done-when and files), `docs/plan/legal-answers.md`
  (close the conflict). Leave `CLAUDE.md` line 90, `interviewing.md:38` and `slices/22` (answer links) as they are.
- Code: a migration `removal_requests(id, entry_id, person_id, asked_by, channel, state, created_at, decided_at)`;
  `functions/api/removal-requests.js` (ask, list, answer); `functions/_lib/access.js` (shared only by the writer);
  a "Stories about me" screen and an "Ask to remove" button on a shared story; strings in `site/data/i18n/en.json`.
- Who can ask: the person, if a member; a parent for a child; the circle's keeper for someone who has died; a
  person with no account through the report button already planned (`legal-answers.md`, "Photos and voice of
  others"), which needs no sign-in.
- What "removed" means is an owner choice (section 6, question 4). The writer is told; the asker sees the outcome.
- Done when: access tests cover every request state, a child, someone who has died and a person with no account.

## 6. Choices for the owner
1. Where stories are kept: A (readable on our servers, never lost) / B (as A, scrambled with our own keys) /
   C (B, plus an optional sealed vault only the person can open) / D (only the person can open any story; lost
   key means lost stories). Technical recommendation: C.
2. Smart writing tools and speech to text: on our servers as planned / only when the person taps "use it" each
   time / on the phone only (fewer tools, some languages missing) / not at all. Technical recommendation: each time.
   Legal item, owner decision, not reviewed by a lawyer: the writing tool runs in the US.
3. Which region holds the stories and accounts: EU only (new empty database, bucket and sign-in tenant now) /
   automatic placement with a note on the privacy page / ask counsel first. Legal item, owner decision, not
   reviewed by a lawyer. No recommendation.
4. When someone asks to be removed from a story: the story is hidden from everyone but the writer at once / the
   writer decides and the story stays shared meanwhile / the story is deleted, the writer's copy included.
   Legal item, owner decision, not reviewed by a lawyer. No recommendation.
