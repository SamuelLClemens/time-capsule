# be4now: DESIGN MASTER, part 2 of 4 (sections 4 and 5: per-screen decisions, open audit findings)

Parts: [DESIGN-MASTER.md](DESIGN-MASTER.md), [DESIGN-MASTER-2.md](DESIGN-MASTER-2.md), [DESIGN-MASTER-3.md](DESIGN-MASTER-3.md), [DESIGN-MASTER-4.md](DESIGN-MASTER-4.md)

## 4. Per-screen and feature decisions

Each line: decision, then source. Status as of the newest source.

**Home (signed out and in)**
- One dominant action, "Tell a story", in sun orange, with today's question. Keep (2026-12-16 audit vs Day One). `DESIGN-AUDIT-2026-12-16.md`
- Desktop header: title and tools side by side only when the frame has room at the chosen text size (container query in rem); else phone layout.
  Guard `scripts/screens/first_view_test.py` (121 of 121; was 61 of 121 on the broken CSS). Any Home header change must keep it green. `HANDOFF.md`, `PLAN.md`
- Text size buttons (100, 150, 200 percent) live in the Home footer; year field no longer overflows at 200 percent. Fixed in the a9 PR. `DESIGN-AUDIT-2026-12-16.md`
- Redesign (B4-DESIGN2, planned): first phone screen at 375 x 812 shows a sentence that says what this is, the main button and the voice way in with a microphone icon and label,
  with no scrolling and one filled orange button. Honest copy only; one invented, labelled example; one proven privacy line at most; desktop uses width with intent (not one 910 px column);
  body lines at most 65 characters; at least 4 type sizes; one alignment rule; equal button widths in a group. Shared plan report, section 5e.
- Home must never mention a book, interview, sharing or account as if it exists until it is live.

**Tell a story (entry)**
- Keyboard is already in the writing box; 3 taps from Home to a saved story (tested 2026-12-14). "A year is enough" lowers the bar. `DESIGN-AUDIT-2026-12-16.md`
- Listening state shows live words ("Hearing: ...") and the button becomes Done; silence never ends it. `DESIGN-AUDIT-2026-12-16.md`
- After a save on this device only, "Tell another story" opens an empty page and the first story stays (B4-TWO-STORIES). `HANDOFF.md`
- Date errors: each wrong date has its own message tied to its field; every screen gets its own title and takes focus; refused storage never says "saved" (B4-CLEAR-ERRORS). `PLAN.md`
- Voice buttons Speak and Done the same width (F3, fixed in PR 134). `DESIGN-AUDIT-2026-12-16.md`, `git log`
- Dictation: the screen says some browsers send voice to the browser maker; the code does not use the on-device mode, against `privacy-signal.md`. Decision open (section 8). `AUDIT-2026-12-17.md`

**My stories (timeline)**
- Empty state: emblem plus the next step ("Press Tell a story"). Loading state: "Loading your stories...". `design-review-2026-12-14.md`
- Hide the duplicate "My story" collection heading when there is one collection (F6, fixed in PR 134). `DESIGN-AUDIT-2026-12-16.md`
- Undo, never confirm dialogs; offline and error text plain and keeps the person's words. `DESIGN-AUDIT-2026-12-16.md`
- Two-column story and timeline on desktop: backlog F4. `HANDOFF.md`

**Interview ("Talk to me")**
- One question at a time, by voice or typed, never presses. Colour hierarchy is wrong in the live build: "Done" outweighs "Talk to me", and the button has no microphone icon. `AUDIT-2026-12-17.md`
- Help panel line "A list of help lines for your country is being prepared." must be real, with 3 sources per country, before the AI key is switched on. `AUDIT-2026-12-17.md`, `plan/decisions.md` row 9

**Account and delete**
- One orange action per screen; delete is crimson; "Keep my account" is the same size as the danger button, no timer, no typing barrier. Keep. `DESIGN-AUDIT-2026-12-16.md`
- "Delete this story" is currently a filled red button; the audit prefers a red outline. `AUDIT-2026-12-17.md` (fix 10)

**Sign in**
- Page must promise nothing while sign-in is off (it promises "an email code or Google"; tapping answers "not switched on yet"). Passwordless, no puzzles. `AUDIT-2026-12-17.md`, `plan/accessibility.md`

**Unknown address**
- Add a short "That page is not here" line above Home (F5, fixed in PR 134). `DESIGN-AUDIT-2026-12-16.md`

**Delete, 30 days, privacy copy**
- A deleted story leaves the live site at once and every other copy within 30 days (owner, "Keep 30 days"). `privacy-design.md`
- Privacy statements in the UI use Signal's tone. Any promise word (safe, private, secure, never) is a legal point: draft to the owner, with Omer Hanegbi or Omri Siri; ship without it until answered. Shared plan report 5e.

**Languages and direction**
- Launch target 11 languages with native review; live 2 of 11 (English, Hebrew), 294 of 294 keys in both. Mirrored Hebrew layout is good: keep. `plan/languages.md`, `AUDIT-2026-12-17.md`
- Machine-translated Hebrew is flagged for native review (owner quality rule 2026-12-17, memory note named in the index; not read here).

**Keepsakes, circles, "Feels like home" (planned, not designed)**
- Poster-style covers with thin frame. Slice 23 (`feels like home`) adapts the poster to each person's stories without moving layout or controls; can move after launch. `plan/design.md`, `plan/slices/23-feels-like-home.md`
- Slice 17: example collection and tutorial; fresh profile reaches the first interview question in two taps; tutorial reads itself aloud. `plan/slices/17-example-and-tutorial.md`

**Rules written for later design**
- No streaks, counters, badges, timers, push or loss framing. "Today's question" stays an invitation. To be written into `docs/plan/design.md`. `DESIGN-AUDIT-2026-12-16.md`
- Refuse StoryWorth's sale countdown and cookie bar pressure; keep its weekly-question idea. `DESIGN-AUDIT-2026-12-16.md`
- Photos: do not say "Save the story first" before offering anything (flagged as feeling like work). `DESIGN-AUDIT-2026-12-16.md`

## 5. Open audit findings, ranked

From `AUDIT-2026-12-17.md` (16 scores, 4.8 of 10) and `DESIGN-AUDIT-2026-12-16.md` (17 of 20). Status marks what newer sources say.

| Rank | Finding | Tag | Status |
|---|---|---|---|
| 1 | Desktop Home broken: title 0 x 288 px, button at 1,218 px (cause: `.foot__textsize { flex-basis: 100% }` in `site/css/app.css:159`) | P0 | FIXED, live 2026-12-17 (PR 137), 121 of 121 |
| 2 | A second story erased the first ("Tell another story" dead) | P0 | FIXED (PR 139) |
| 3 | Visitor cannot finish anything: sign-in off, words stay on one device, no download, page promises a sign-in | P0 | OPEN; needs owner switches; "download device-only words" is audit fix 7 (small, no owner) |
| 4 | Dictation may send voice to the browser maker, against our own rule | P1 | OPEN; owner choice (section 8) |
| 5 | Date errors give the wrong advice; every screen titled "be4now"; focus not moved on a screen change | P1 | B4-CLEAR-ERRORS: shipped per the shared plan report (PR 140); verify on the live screen (UNKNOWN here) |
| 6 | Home says nothing specific: generic tagline, no example, no mention of voice interview | P1 | OPEN; B4-DESIGN2 |
| 7 | Home at 1440: one 910 px framed column, 3 text sizes (StoryWorth 13, Signal 5), header tools mid-row | P2 | OPEN; F4 and B4-DESIGN2 |
| 8 | Colour hierarchy on interview ("Done" outweighs "Talk to me"); "Delete this story" filled red | P2 | OPEN |
| 9 | Alignment and widths: left buttons under centred emblem, uneven widths | P2 | OPEN; B4-DESIGN2 for Home |
| 10 | "Talk to me" has no microphone icon (one icon style rule: text label on every icon) | P2 | OPEN |
| 11 | Key buttons below the fold: Save at 1,263 px, "Yes, begin" at 1,174 px on an 812 px screen; story page 3,536 px | P2 | OPEN (keep the main button in view) |
| 12 | Browser refuses storage yet screen says "Saved on this device" (`site/js/lib/store.js:107`, `isDurable()` never called; read in code, not reproduced) | P2 | B4-CLEAR-ERRORS covers it per its done-criterion; verify |
| 13 | No reward moment after a save, no count or shelf; sign-in off, 5 of 29 keepsake slices live | P3 | OPEN; B4-REWARD |
| 14 | No privacy, terms or about page (404) | P2 | OPEN; drafts hidden in `plan/privacy-draft.md`, `plan/terms-draft.md` |
| 15 | F2 text size control unreachable | P2 | FIXED (a9) |
| 16 | F1 200 percent overflow of the year field | P1 | FIXED (a9) |
| 17 | F3 voice buttons unequal, F5 unknown-address message, F6 duplicate collection heading | P3 | FIXED (PR 134, a9b) |
| 18 | F4 two-column desktop layout | P3 | BACKLOG, keep |

Not measured and still UNKNOWN: a real phone, a screen reader (VoiceOver), a real network, signed-in screens speed, a test with real people.
AI-slop list still true on live (`AUDIT-2026-12-17.md`): tagline fits any product; no example story, keepsake, person or maker; a stack of identical pill buttons.
Not found: gradient hero, card grids, emoji, stock photos, invented numbers, fake reviews.

