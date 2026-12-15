# Time Capsule: plan

Working title. Kickoff on 2026-10-09 and 2026-10-10 (Opus). This file is the index of the plan: the slice
list, and links to the parts. Each part is a small file; read only the parts a task names. The map of every
file is `docs/README.md`. When a slice ships, `/handoff` updates its status here and in its slice file.

## Parts
- [Interview record (verbatim)](plan/interview.md), [part 2](plan/interview-2.md)
- [Strategy: the killer feature, the claim and the audiences](plan/strategy.md)
- [Costs](plan/costs.md)
- [Goals and non-goals](plan/goals.md)
- [Product shape](plan/product.md)
- [Interviewing](plan/interviewing.md)
- [Editing](plan/editing.md)
- [Architecture decisions](plan/architecture.md)
- [Data](plan/data.md)
- [Keepsake formats](plan/keepsakes.md)
- [Accessibility commitments (hard requirement)](plan/accessibility.md)
- [Languages](plan/languages.md)
- [Design: the retro space-age poster](plan/design.md)
- [Security and privacy baseline](plan/security.md)
- [Guards (`scripts/check.py`, pre-commit hook and CI)](plan/guards.md)
- [After launch](plan/after-launch.md)
- [Legal review (launch gate)](plan/legal.md)
- [Open decisions](plan/decisions.md)
- [Ideas](plan/ideas.md)

## Build order (reordered 2026-12-01)
Slice numbers, issue numbers and file names do not change; only the order of building does, so the lead
feature (the interviewer that knows your family, `plan/strategy.md`) reaches real users before the rest.
1. Slices 1 to 10 as numbered (foundation, entries, voice, photos, interview).
2. Then 20, 21, 22 (circles, stories about each other, weekly question and answer links).
3. Then 11 to 19 (story writer, collections and trips, family and kid mode, keepsakes, translations,
   example, offline, sharing), then 23 to 25.
Parts of 20 to 22 that need a later slice move with it, so nothing is built twice:
- The child criteria in slices 20 and 21 (a child takes part through the parent's profile; a child's story in
  the access tests) wait for slice 13, which builds child profiles.
- The access-test case "a story told by a person without an account" waits for slice 22's answer links.
- Slice 21 "Read also" `docs/plan/editing.md` applies only to versions; the AI story writer (slice 11) comes later.
Decision needed before slice 20 starts: none new. Decision 8 (consent wording) must be cleared with the legal
contacts before slice 21, as before; with this order that moment comes earlier, so send the legal topics (issue #5) soon.

## Score of 2026-12-14
16 criteria, `SCORE-2026-12-14.md` (old ten 6.3, new six 4.9, all 16 about 5.9); the Fable plan to 9 is `plan/plan-to-9-2026-12-14.md` (build order 1 AXE, 2 STORY1, 3 NEXT). Earlier: the
2026-12-08 audit (5.8, PRs 90 to 102 merged) is folded into the 2026-12-09 audit below.

## Audit of 2026-12-09 (B4-AUD-A)
Score 1 is 6.15 of 10; 29 slices, in `AUDIT-2026-12-09.md` (goals and files in `audit-2026-12-09-detail.md`). Start now,
no owner step: B4-HEALTH, B4-DEVGUARD, B4-SCREENS, B4-LIVECHECK, B4-HSTS, B4-PERF, B4-BACKUP-BUILD, B4-NAME. Stacked after:
B4-IDS, B4-PURGE, B4-WRITER (same files). Not yet in the list above and now recorded here:
- Recorded, not built: B4-PURGE (erase soft-deleted stories after 30 days, `backup-plan.md` 4b);
  B4-IDS (free client id POST succeeds, taken one 404); B4-AUTH0-DELETE (remove the sign-in record on
  account delete); B4-PREVIEW-DB, B4-MONITOR, B4-BACKUP-BUILD (owner accounts). No endpoint calls `rotateSession` yet.

- B4-UPD1 shipped 2026-12-14 (PR 110), `update-delivery.md`.

## Privacy slices (B4-PRIVACY, planned 2026-12-08, not started)
Design: `privacy-design.md`; owner answers: `plan/decisions.md`. Each waits for the answer it names.
- B4-REGION: EU D1, R2, sign-in tenant while empty (Q3). B4-ENCRYPT: own keys (B). B4-VAULT: sealed vault (C).
- B4-AI-CONSENT: a yes per use for AI and speech (Q2). B4-HELPERS: analytics off, log check.
- B4-WRITER: "Writer decides" and removal requests (L3).
- B4-CONSENT-TEXTS: DONE (draft, hidden): `plan/consent-drafts.md`, the three texts in plain words, per L3; waits for the owner to read and OK them.
- B4-TERMS: DONE (drafts, hidden): `plan/privacy-draft.md` and `plan/terms-draft.md` with a [PRODUCT] placeholder and a list of
  sentences the code cannot back; waits for the owner to read and OK them. Not reviewed by a lawyer.
- B4-NAME: the name be4now will change; shortlist, checks, the owner chooses. Nothing renamed yet.

## Slices
Each slice is one Sonnet session (build order: see Build order above): `/slice`, build on `feat/<slice>`, verify at 375px and 1280px, PR,
`/handoff`. "You do" marks steps only the owner can take (accounts, purchases, secrets). Each slice has a
GitHub issue; its PR says `Closes #<issue>`.

### Foundation
| # | Slice | Goal | Status | Issue |
|---|---|---|---|---|
| 1 | [Skeleton deploys](plan/slices/01-skeleton-deploys.md) | the app shell is live on Cloudflare Pages in the poster colours, by day and night, with English and a mirrored Hebrew stub. | merged ([#41](https://github.com/SamuelLClemens/time-capsule/pull/41)); live check results recorded ([#66](https://github.com/SamuelLClemens/time-capsule/pull/66)) | [#8](https://github.com/SamuelLClemens/time-capsule/issues/8) |
| 2 | [Name and domain](plan/slices/02-name-and-domain.md) | a final name with an available domain. | be4now chosen and applied in the app ([#57](https://github.com/SamuelLClemens/time-capsule/pull/57), [#58](https://github.com/SamuelLClemens/time-capsule/pull/58)); live on Cloudflare Pages ([#61](https://github.com/SamuelLClemens/time-capsule/pull/61)); open: trademark check, registrar holder and renewal | [#9](https://github.com/SamuelLClemens/time-capsule/issues/9) |
| 3 | [Style gate](plan/slices/03-style-gate.md) | you choose how strong the poster look is. | done: owner picked B, geometric sans (O4, 2026-12-04); Jost self-hosted | [#10](https://github.com/SamuelLClemens/time-capsule/issues/10) |
| 4 | [Design system and accessibility base](plan/slices/04-design-system-and-accessibility-base.md) | the chosen look as reusable tokens and components, with accessibility measured. | merged ([#63](https://github.com/SamuelLClemens/time-capsule/pull/63), logo [#64](https://github.com/SamuelLClemens/time-capsule/pull/64)) | [#11](https://github.com/SamuelLClemens/time-capsule/issues/11) |
| 5 | [Backend foundations](plan/slices/05-backend-foundations.md) | the server side exists and is testable on localhost. | done: D1, R2 bucket be4now-media, health and types guard | [#12](https://github.com/SamuelLClemens/time-capsule/issues/12) |
| 6 | [Sign-in and profiles](plan/slices/06-sign-in-and-profiles.md) | people sign in without passwords and see only their own data. | built (PR 78); open: the owner's provider steps, live sign-in answers "unavailable" | [#13](https://github.com/SamuelLClemens/time-capsule/issues/13) |

### Capture
| # | Slice | Goal | Status | Issue |
|---|---|---|---|---|
| 7 | [Entries](plan/slices/07-entries.md) | write, date, edit and delete entries, with every version kept; see them on a Today timeline. | built (PRs 82 and the screens PR); open: the owner applies migration 0003 to production | [#14](https://github.com/SamuelLClemens/time-capsule/issues/14) |
| 8 | [Voice both ways](plan/slices/08-voice-both-ways.md) | speak into any text box and hear any text read aloud. | planned | [#15](https://github.com/SamuelLClemens/time-capsule/issues/15) |
| 9 | [Photos](plan/slices/09-photos.md) | add photos privately, with dates and optional places. | built (9a, 9b) | [#16](https://github.com/SamuelLClemens/time-capsule/issues/16) |
| 10 | [Interview](plan/slices/10-interview.md) | "Talk with me", a warm AI interview that asks one question at a time, hands-free or typed, follows the person's lead and never presses. | planned | [#17](https://github.com/SamuelLClemens/time-capsule/issues/17) |
| 11 | [Story writer and editing](plan/slices/11-story-writer.md) | entries and interviews become a story in the person's own words, which the person changes by typing, by telling the AI, or by confirming its questions. | planned | [#18](https://github.com/SamuelLClemens/time-capsule/issues/18) |
| 12 | [Collections and trips](plan/slices/12-collections-and-trips.md) | organise entries into collections and record a trip as it happens. | planned | [#19](https://github.com/SamuelLClemens/time-capsule/issues/19) |
| 13 | [Family and kid mode](plan/slices/13-family-and-kid-mode.md) | a child keeps a picture journal under a parent's account. | planned | [#20](https://github.com/SamuelLClemens/time-capsule/issues/20) |

### Keepsakes
| # | Slice | Goal | Status | Issue |
|---|---|---|---|---|
| 14 | [Keepsake engine](plan/slices/14-keepsake-engine.md) | the first keepsakes: Photobook and Autobiography. | planned | [#21](https://github.com/SamuelLClemens/time-capsule/issues/21) |
| 15 | [More formats](plan/slices/15-more-formats.md) | the remaining launch formats, and keepsakes in another language. | planned | [#22](https://github.com/SamuelLClemens/time-capsule/issues/22) |

### Reach and resilience
| # | Slice | Goal | Status | Issue |
|---|---|---|---|---|
| 16 | [Translations](plan/slices/16-translations.md) | all 11 launch languages ready for native review. | planned | [#23](https://github.com/SamuelLClemens/time-capsule/issues/23) |
| 17 | [Example and tutorial](plan/slices/17-example-and-tutorial.md) | a first-time user understands the app without help. | planned | [#24](https://github.com/SamuelLClemens/time-capsule/issues/24) |
| 18 | [Offline and install](plan/slices/18-offline-and-install.md) | the app installs to a phone's home screen, and entries, clips and photos can be captured without a connection. | shell part done (PR 69); the capture queue comes with slices 7 to 9 | [#25](https://github.com/SamuelLClemens/time-capsule/issues/25) |
| 19 | [Sharing](plan/slices/19-sharing.md) | a person shares a keepsake through a private link that they can revoke. | planned | [#26](https://github.com/SamuelLClemens/time-capsule/issues/26) |

### Family and friends
| # | Slice | Goal | Status | Issue |
|---|---|---|---|---|
| 20 | [Circles and people](plan/slices/20-circles-and-people.md) | a family or a group of friends shares a private circle, and the circle knows its people and how they are related. | planned | [#27](https://github.com/SamuelLClemens/time-capsule/issues/27) |
| 21 | [Stories about each other](plan/slices/21-stories-about-each-other.md) | people tell stories about each other and together, a family member can sit with a storyteller through an interview, and a story about someone reaches others only after that person says yes. | planned | [#28](https://github.com/SamuelLClemens/time-capsule/issues/28) |
| 22 | [Weekly question and answer links](plan/slices/22-weekly-question.md) | people who opt in get one gentle question a week by email, in their language, and answer it in the app with one tap; a circle member can send a private link that lets a person without an account answer an interview. | planned | [#29](https://github.com/SamuelLClemens/time-capsule/issues/29) |

### Launch
| # | Slice | Goal | Status | Issue |
|---|---|---|---|---|
| 23 | [Feels like home](plan/slices/23-feels-like-home.md) | the poster look adapts to each person's stories without moving the layout or the controls, and without breaking contrast. | planned; can move to after launch | [#30](https://github.com/SamuelLClemens/time-capsule/issues/30) |
| 24 | [Launch readiness](plan/slices/24-launch-readiness.md) | everything a person puts in can come out and can be deleted, the limits are fair, and the app passes a full accessibility audit. | planned | [#31](https://github.com/SamuelLClemens/time-capsule/issues/31) |
| 25 | [Public launch](plan/slices/25-public-launch.md) | anyone can sign up on the public domain, with the sign-offs, protections and statements in place. | planned | [#32](https://github.com/SamuelLClemens/time-capsule/issues/32) |
