# Privacy design, part 2: Signal as the model, and the outside helpers

Part of `privacy-design.md` (B4-PRIVACY, 2026-12-08). Source ids in brackets are listed with links in
[privacy-sources.md](privacy-sources.md). AGREED means at least 3 independent sources agree; otherwise ESTIMATED with the reason.

## 2. What Signal does that applies here
| Practice | What Signal does | Sources | Status |
|---|---|---|---|
| Collect as little as possible | Asked by courts, Signal could hand over only the date an account was made and the last date it connected | S1, S2, S3, S4 | AGREED |
| End-to-end encryption | Messages and calls are encrypted on the sender's phone and opened only on the receiver's, by default, with the published Signal Protocol | S5, S6, S7, S8 | AGREED |
| What the server cannot read | Message content, profile names and photos, group names and members. Contact matching runs in a sealed processor (SGX) | S6, S9, S10, S4, S11 | AGREED for content and groups; ESTIMATED for the sealed contact matching (Signal's own pages only) |
| Sealed metadata | "Sealed sender" hides who sent a message from Signal's own server. Researchers showed timing can still link sender and receiver | S12, S13, S14, S15 | AGREED, with that limit |
| No ad or tracking helpers | A nonprofit funded by donations; it does not sell or rent data | S16, S6, S17, S4, S11 | AGREED for nonprofit and no selling; ESTIMATED for "no trackers" (no independent source says it in so many words) |
| Open, published design | Protocol specifications are public, the apps and server are open source, independent teams have analysed the protocol | S5, S7, S4, S8 | AGREED. Limit: the server's anti-spam part is closed |
| Key loss | Messages live only on the devices. The Signal PIN restores profile and settings, not messages. The 2025 backups use a 64-character key Signal never sees; losing it loses the backup for good | S18, S19, S20, S21, S23 | AGREED |

What be4now takes from it:
- Collect as little: email only (no phone number), no visitor analytics, no address in any table or log,
  no personal data in logs (already true in code), short log keeping.
- No helper on our pages: CSP `'self'` already blocks every third-party script, font and tracker.
- Publish the design: this file and a plain-words "How we protect your stories" page. The code stays closed
  (owner position of 2026-12-02, `docs/plan/legal-answers.md`), so this is published design, not open source.
- Keys the server never holds, where the person chooses it: the sealed vault (option C).
- Treat metadata as private: who a story is about and who shares with whom is read only through `canAccess`.

## Where Signal's model does not fit a story archive
- Key loss: Signal accepts that a lost key loses history. A family archive is meant to last decades and to be
  read by older people who lose phones and passwords. Losing every story is the worst outcome for this user.
- The lead feature: one relative's stories shape another relative's interview (`docs/plan/strategy.md`), and
  the AI checks a story against others the person may read (`docs/plan/security.md`). Both need several people's
  text readable in one place. A server cannot compute on content it cannot read; device-side processing or a
  sealed-processor design are the only ways out, and both are hard [E1, E2, E3: AGREED].
- Smart writing tools, server speech to text and keepsake PDFs printed on the server: the same limit.
- Family sharing across generations and legacy access after a death: Signal has no "open after I die" path.
- Ordinary memory loss: Signal can say "start again"; be4now cannot.

What the leaders in private storage and password managers do about recovery (all vendor-documented; fewer than
3 independent sources each, so ESTIMATED by our rule):
- 1Password: an account password plus a Secret Key the company cannot recover; a printed Emergency Kit; in a
  family account an organizer can start recovery for a member, so two organizers are advised [R1, R2, R3, R4].
- Bitwarden: the company cannot reset the master password; Emergency Access lets a trusted contact view or take
  over after a waiting time the owner sets; business admins can recover members [B1, B2, B3, B4].
- Apple Advanced Data Protection: opt-in end-to-end encryption; setup asks for a recovery contact or recovery
  key, and Apple cannot recover otherwise; a Legacy Contact with an access key and a death certificate can reach
  the data after a death [A1, A2, A3].
- Proton: a password reset without a recovery phrase or file loses access to old encrypted data [P1, P2, P3].
- Google Inactive Account Manager: up to 10 people are told or given data after a chosen time of inactivity [G1].
- Common pattern: end-to-end encryption is offered as an informed opt-in, with at least two recovery paths
  (a printed key and a trusted person) and a named legacy contact. Option C copies this pattern.

## 4. Outside helpers
"Now" is cheap: there are almost certainly no real users, D1 and R2 are pinned to a region only when created
[H1, H2, H3], and an empty database, bucket or sign-in tenant can be replaced at almost no cost.

| Helper | Verdict | Reason | Privacy-first alternative | Work |
|---|---|---|---|---|
| Sign-in: Auth0 | Keep, move to an EU tenant now | Not live yet. A tenant's region is chosen at creation; moving means a new tenant (ESTIMATED: community sources, vendor states only the name is fixed) [H14, H16]. Later, every user would be exported and imported and sign in again [H15] | In-house passkeys plus an emailed code [H29]: removes one company that sees every sign-in, needs an email sender. Kinde Dublin and Zitadel Frankfurt are EU-hosted fallbacks [H26, H27] | Owner: create the EU tenant, enter 4 values, delete the US tenant. Claude: none. Passkeys in-house: about 2 slices |
| Email: not chosen (decision 7) | Choose with privacy terms | Weekly question is opt-in. Cloudflare Email Service keeps delivery logs; full content only if "preview" is on, about 7 days; data location not stated (ESTIMATED) [H12, H13] | A provider with a documented EU region, tracking off, previews off; Amazon SES Frankfurt is one (`docs/research/email-providers.md`) | Part of slice 22 |
| Smart writing tools: Anthropic | Keep, but only per use, with no retention if possible | Inputs not used for training by default; kept up to 30 days; zero retention only by agreement; processing "us" or "global" only, no EU [H18, H19, H20, H21] (vendor only, ESTIMATED) | Cloudflare Workers AI open models: no training, no keeping beyond the request, but location not stated [H6, H7]. On the phone: not phone-class yet [H25] | Per-use consent and a "what leaves your phone" note: part of slices 10 and 11. Retention agreement: contract, counsel |
| Speech to text: not chosen (decision 5) | Workers AI Whisper per use; never the browser's built-in dictation | Chrome's built-in dictation sends audio to Google unless on-device mode is forced (`docs/research/speech-engines.md`) [H22] | Whisper in the browser (WebGPU), opt-in, a large download, short clips [H23, H24] | Part of slice 8; in-browser Whisper: 1 extra slice |
| Hosting: Cloudflare Pages, D1, R2 | Keep, recreate D1 and R2 with an EU jurisdiction while empty | D1 and R2 jurisdictions are fixed at creation [H1, H3]. R2 encrypts at rest with Cloudflare's keys; customer keys (SSE-C) exist [H4, H5] | Option B adds our own key on top | 1 slice plus owner steps (new database and bucket, `jurisdiction = "eu"` in `wrangler.toml`) |
| Logs: Cloudflare | Keep minimal | Live tail does not persist; Workers Logs keep up to 7 days when on [H8, H9]; state not seen | Leave persistent logs off or sampled; never log personal data (already true) | Owner check in the dashboard |
| Analytics: Cloudflare Web Analytics | Remove | Owner decided to switch it off; cookieless [H10, H11] but not needed | None. Count sign-ups in our own database without personal data if ever needed | Owner step (`OWNER-STEPS.md` Part 1); state UNKNOWN |
| Error tool | None today; keep it that way | A third-party error tool would see page content | Own endpoint that stores an error code and release only | Only if needed |
| Backups: planned Backblaze B2 | Keep the plan | Encrypted with `age` before upload; only the owner's key opens it (`docs/backup-plan.md`) | Already the Signal pattern | B4-BACKUP |
| Code hosting: GitHub | Keep | Holds code only, never user data | None needed | None |

Region of every helper is a legal item, owner decision, not reviewed by a lawyer.
