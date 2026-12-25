# be4now: DESIGN MASTER

One consolidated design file for the project. It merges the design material that was spread over audits, reviews,
plans, memory notes and shared reports. It links to every source and deletes none of them. Read this first before any
design slice; open a source only for its detail.

Written 2026-12-18. Working title "be4now"; the name will change (backlog B4-NAME). Nothing below is designed around the word.
Method of this merge: read-only on the sources listed in section 9. Facts that no source states are marked ESTIMATED.
Checkout note: the local checkout where this was written was at `4cf0d60` (PR 139). The shared plan report says `origin/main`
had reached `6373304` (B4-CLEAR-ERRORS, PR 140). Status lines below follow the newest source and say which.

Parts: [DESIGN-MASTER.md](DESIGN-MASTER.md), [DESIGN-MASTER-2.md](DESIGN-MASTER-2.md), [DESIGN-MASTER-3.md](DESIGN-MASTER-3.md), [DESIGN-MASTER-4.md](DESIGN-MASTER-4.md)

## 1. Purpose and status

- **Product:** stories and keepsakes by voice, writing and photos, for older people and the relatives who sit beside them.
  Lead feature (decided 2026-10-12): the interviewer that knows your family (`plan/strategy.md`, named in `plan/decisions.md` row 10).
- **Live:** www.be4now.com, every push to `main` deploys (Cloudflare Pages). Static site, vanilla JS, Workers and D1 behind it.
- **Look: decided and closed.** Retro space-age poster, intensity B, Jost (owner decision O4, 2026-12-04). Work happens inside it.
- **Design score now:** audit 2026-12-17 gave 4.8 of 10 overall; C12 "design against the leader" 4 of 10 (4 of 10 points met).
  It was 9 on 2026-12-14 and was marked down as too generous (375 px only, no side by side).
- **Shipped since that audit (per `HANDOFF.md` and the shared plan report):** B4-DESKTOP-FIX (PR 137), B4-TWO-STORIES (PR 139),
  B4-CLEAR-ERRORS (PR 140, reported in the shared plan; `HANDOFF.md` still calls it next, so the newest source wins: shipped).
- **Next design slice:** B4-DESIGN2, the Home screen (brief in the shared plan report, section 5e). No session started on 2026-12-18.
- **Live gap that limits any design promise:** sign-in, AI interview, keepsakes and sharing are not live (migrations 0003 to 0008
  not applied; live schema 0002). Home may promise only what works today: tell a story by typing or speaking, kept on this device.

## 2. Brand and visual language

Sources: `docs/plan/design.md` (tokens and direction), `docs/DESIGN.md` (style gate result, O4), `site/css/tokens.css` (the tokens themselves).

**Direction**
- Grounds: cream poster paper by day, navy night poster at night. Night follows the device; no manual switch (by design).
  (Replaced 2026-12-25 by the owner's pick of the seaside look, `docs/plan/design-update.md`; it applies to the live screens until they are rebuilt.)
- One sun orange (`#E8632A`) is the only action colour. Red means danger only. Stripes are rust, teal, mustard, sage and never orange
  (Mekong measured the poster orange stripe at dE00 5.3 from the action colour, so it would read as a button).
- Intensity B: stripes, emblem (the open book of three stripe pages with the sun rising above it, four-point stars on the button), thin inset frame, bands under headers.
  A (stripes only) and C (full poster with grain, heavy frame) were seen and not picked.
- Optional paper grain, never behind body text. Keepsake covers use poster style.
- Exclusion: never imitate NASA's logotype, insignia or artwork. The app has its own emblem. The poster image is personal reference only:
  never commit, publish or embed it.

**Tokens (ratios measured with the WCAG formula, compared unrounded)**
| Role | Day | Night |
|---|---|---|
| bg, surface, surface-2 | `#F3EBDA`, `#FBF7EE`, `#EDE3CF` | `#131A2E`, `#1C2541`, `#243050` |
| ink | `#17203A` (13.6 on bg) | `#F3E8D2` (14.2) |
| ink-soft | `#404961` (7.6) | `#C2BEB4` (9.3) |
| action fill and label (large bold only) | `#E8632A` on `#17203A`, 4.79 | on `#131A2E`, 5.14 |
| danger fill and label | `#B0103A` on white, 7.04 | `#FF6B81` on `#1F0705`, 7.03 |
Full table (accent, teal, danger text, borders, stripes, stars): `docs/plan/design.md`.
- Floors: normal text 7:1, large bold text (24 px and up) 4.5:1, graphics 3:1. Guard `contrast` measures every token pair.
- Coloured text sits on bg or surface only.

**Type, space, shape, motion**
- Display face: Jost 3.710, variable 100 to 900, SIL OFL 1.1, one file `site/fonts/jost-variable.woff2` (50,396 bytes). Covers Latin
  and Cyrillic; no Hebrew, Arabic, Devanagari, Chinese or Japanese (system and Noto fallback in `--font-ui`; self-hosted Noto subsets are a later step).
  Stories keep the serif (Iowan Old Style, Palatino, Georgia).
- Scale: 18, 20, 24, 32 px in use on every screen (rem 1.125 to 2); smallest text 18 px; line height 1.5, headings 1.2; story measure 34 em.
- Space: 4, 8, 12, 16, 24, 32, 48, 64 px as rem. Two stray values (7.5 and 10 px) were flagged on 2026-12-14 and not confirmed fixed (UNKNOWN).
- Shape: radius 8, 16, 24 px and pill; tap targets 64 px or more; emblem 160 px or more across on a phone. Breakpoints 768 and 1024 px.
- Motion 200 ms, none under reduced motion; focus ring 4 px of ink at 3 px offset; `.btn:active` scales to 0.97.

**Accessibility commitments (hard requirement, `docs/plan/accessibility.md`)**
- WCAG 2.2 AAA where it applies; 64 px targets; no time limits; no gesture-only or drag-only action; undo instead of confirm dialogs.
- Text to 200 percent without breakage; a mic on every text box and a speaker on every text; silence never ends an answer.
- axe-core on every slice at 375 and 1280 px, zero serious or critical issues; VoiceOver walkthroughs in slices 4, 10, 21 (not done).

**Privacy as design (owner, 2026-12-08)**
- Signal is the model for privacy practice and tone: say the fact, no fear, no legalese. Facebook and LinkedIn are not a model for be4now
  (memory: `privacy-model-signal-not-social-networks.md`). Pages load no third-party script, font or tracker (CSP `'self'`).
- The device talks only to our server (memory `device-talks-only-to-our-server`, named in the privacy-model note's index line; not itself read here).

## 3. Method

Standing method for every site slice (shared plan report, section 3; memory `design-loop-fresh-critic`). Owner approved "plan plus first
brief", not yet each rule individually (memory note says so).

1. **Read first:** this file, `docs/plan/design.md`, `docs/DESIGN-CHECKLIST.md` of the workspace, the leaders report.
2. **Leaders as the model** (owner, 2026-12-10; global rule 10): name the leaders, say what was taken and what was not. Patterns only,
   never their words, pictures or layout. 3 sources per leader or ESTIMATED.
   - be4now leaders: StoryWorth (audience, says the result first), Remento (voice first, "They just talk"), Signal (one sentence, few sizes,
     calm tone, privacy), Day One (polish; blocked automated visits on 2026-12-14 and 2026-12-16 in part, never bypassed).
     Apple Journal and Remento flows were not opened on 2026-12-16 (ESTIMATED).
   - `design-leaders-2026-12-10.md` lists 11 general leaders (GOV.UK, Things 3, Todoist and others) written for Zimpost. Principles 1, 2, 3, 11, 12
     (task first, plain words, calm large text, try first and ask for little, skippable brief onboarding) apply here; the app-specific rows do not.
3. **Evidence audit:** screenshots of the main journey at 1440 and 375, each problem marked CONFIRMED, SUSPECTED or UNTESTED.
4. **Three directions** from three isolated subagents (Sonnet, medium) as rendered screenshots of the same real page, each naming its leader.
5. **Pick by fit to the user's main task.** Show the three pictures on the owner desk with a recommended one; keep building with it unless the owner picks another.
6. **Build the main journey with every state:** loading, empty, error, success.
7. **Fresh-context critic** (did not build it) scores the real screenshots at 1440 and 375, answers "What makes this look machine-made first?"
   and "Which one change helps the user most?". At most 3 rounds.
8. **Pass: 85 of 100 and no serious fault in the main journey.** Under 85 after 3 rounds: do not merge, write scores and gap to the owner desk, stop.
9. **Proof on the real screen, 375 px too.** Headless Chrome over CDP (the browser pane is always hidden). Parse-check JS with `jsc -m`. 200 percent text and 320 px: 0 px sideways scroll.
10. **Record the lesson** in this file, section 6.

Scorecard weights (shared plan report): finish the main task 20, easy to understand 15, looks like itself not machine-made 15, organised around the
user 10, controls feedback motion 10, phone 10, accessibility 5, speed 5, trust 5, works reliably 5.

Libraries rule (memory `design-brief-and-choiceful-libraries`, `ui-libraries-lessons-2026-12-17.md`): one short DESIGN brief per project (this file plus
`docs/plan/design.md`); a slice names the part and the leader; before any dependency check last release, licence, weight and try native HTML first;
no outside connector or component gallery (shadcn, 21st.dev) without the owner. Single-source video, so ESTIMATED. Here: no build step, CSP `'self'`.
"Council" skill from the video: not installed (owner, 2026-12-18).

Checklist habits to avoid (`DESIGN-CHECKLIST.md`, written for the Almanac; its brand rules do not apply here): identical card grids, hero-metric blocks, gradient text,
decorative glass, emoji as icons, claims not from supplied data. Its sections 2 and 3 (verify list, 0 to 4 audit, P0 to P3 tags) are the same scale used in 2026-12-16 here.

