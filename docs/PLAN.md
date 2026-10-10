# Time Capsule: plan

Working title. Kickoff on 2026-10-09 and 2026-10-10 (Opus). This file is the index of the plan: the slice
list, and links to the parts. Each part is a small file; read only the parts a task names. The map of every
file is `docs/README.md`. When a slice ships, `/handoff` updates its status here and in its slice file.

## Parts
- [Interview record (verbatim)](plan/interview.md)
- [Goals and non-goals](plan/goals.md)
- [Product shape](plan/product.md)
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

## Slices
Each slice is one Sonnet session: `/slice`, build on `feat/<slice>`, verify at 375px and 1280px, PR,
`/handoff`. "You do" marks steps only the owner can take (accounts, purchases, secrets).

### Foundation
| # | Slice | Goal | Status |
|---|---|---|---|
| 1 | [Skeleton deploys](plan/slices/01-skeleton-deploys.md) | the app shell is live on Cloudflare Pages in the poster colours, by day and night, with English and a mirrored Hebrew stub. | next |
| 2 | [Name and domain](plan/slices/02-name-and-domain.md) | a final name with an available domain. | research done; the owner chooses |
| 3 | [Style gate](plan/slices/03-style-gate.md) | you choose how strong the poster look is. | planned |
| 4 | [Design system and accessibility base](plan/slices/04-design-system-and-accessibility-base.md) | the chosen look as reusable tokens and components, with accessibility measured. | planned |
| 5 | [Backend foundations](plan/slices/05-backend-foundations.md) | the server side exists and is testable on localhost. | planned |
| 6 | [Sign-in and profiles](plan/slices/06-sign-in-and-profiles.md) | people sign in without passwords and see only their own data. | planned |

### Capture
| # | Slice | Goal | Status |
|---|---|---|---|
| 7 | [Entries](plan/slices/07-entries.md) | write, date, edit and delete entries; see them on a Today timeline. | planned |
| 8 | [Voice both ways](plan/slices/08-voice-both-ways.md) | speak into any text box and hear any text read aloud. | planned |
| 9 | [Photos](plan/slices/09-photos.md) | add photos privately, with dates and optional places. | planned |
| 10 | [Interview](plan/slices/10-interview.md) | "Talk with me", a warm AI interview, one question at a time. | planned |
| 11 | [Story writer](plan/slices/11-story-writer.md) | entries and interviews become a story in the person's own words. | planned |
| 12 | [Collections and trips](plan/slices/12-collections-and-trips.md) | organise entries into collections and record a trip as it happens. | planned |
| 13 | [Family and kid mode](plan/slices/13-family-and-kid-mode.md) | a child keeps a picture journal under a parent's account. | planned |

### Keepsakes
| # | Slice | Goal | Status |
|---|---|---|---|
| 14 | [Keepsake engine](plan/slices/14-keepsake-engine.md) | the first keepsakes: Photobook and Autobiography. | planned |
| 15 | [More formats](plan/slices/15-more-formats.md) | the remaining launch formats, and keepsakes in another language. | planned |

### Reach and resilience
| # | Slice | Goal | Status |
|---|---|---|---|
| 16 | [Translations](plan/slices/16-translations.md) | all 11 launch languages ready for native review. | planned |
| 17 | [Example and tutorial](plan/slices/17-example-and-tutorial.md) | a first-time user understands the app without help. | planned |
| 18 | [Offline and install](plan/slices/18-offline-and-install.md) |  | planned |
| 19 | [Sharing](plan/slices/19-sharing.md) |  | planned |
| 20 | [Feels like home](plan/slices/20-feels-like-home.md) |  | planned |

### Launch
| # | Slice | Goal | Status |
|---|---|---|---|
| 21 | [Launch readiness](plan/slices/21-launch-readiness.md) |  | planned |
| 22 | [Public launch](plan/slices/22-public-launch.md) |  | planned |
