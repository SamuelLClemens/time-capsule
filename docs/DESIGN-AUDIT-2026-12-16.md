# be4now design and UX audit, 2026-12-16 (slice B4-DESIGN-AUDIT-1)

Read-only. No app code changed. Method: `DESIGN-CHECKLIST.md` of the Nomadic Almanac repo (read by path), five dimensions scored 0 to 4, findings tagged P0 to P3 with a measured value. Shape follows the Zimpost report of the same date.
Build measured: `main` at d39187b (slice 8, voice both ways). The repo's own local stub server (`scripts/screens/run.py`, invented data) plus headless Chrome over CDP and a driver kept outside the repo. No live URL, database or account touched; no real voice, photo or personal data (voice used the repo's fake recognition engine).
Screens: 16 states (Home out and in, Sign in, Gallery, Tell a story empty, typed, listening, no speech engine, open story, My stories list, empty, error, undo, Account, Delete account, unknown address). Widths 375 and 1440, light and dark, plus 375 with iPhone insets (47 top, 34 bottom). 80 combinations.

## Settled findings not repeated
`SCORE-2026-12-14.md`, `design-review-2026-12-14.md`, `MEASURE-C1-2026-12-15.md`, the axe-core step and `screens/run.py` already cover contrast, 64 px targets, axe violations and speed on Home. This run re-measured them and they hold. Not re-argued: Lighthouse 100 on signed-out Home, sign-in "unavailable" on production (SCORE C11), 2 of 11 languages, not-yet-live migrations.

## Scores (0 to 4)
| Dimension | Score | One-line reason |
|---|---|---|
| Accessibility | 3 | 0 contrast, name, label, heading or focus-ring failures in 16 states. Held back by a 200% text overflow (F1) and no in-app text size control in production (F2). No screen reader run (UNKNOWN). |
| Performance | 4 | Layout shift 0.0272 worst of 48 readings (3 runs each); 0 on most. Load speed is in `MEASURE-C1` (LCP 927 ms, Home only), not re-measured here. |
| Theming and tokens | 4 | 0 raw colours or px sizes outside `tokens.css` (grep of the 3 other CSS files). Day and night both designed, night follows the device (no manual switch, by design). |
| Responsive | 3 | 0 sideways scroll at 375 and 1440; insets honoured. Held back by F1 (101 px at 200% text) and a 910 px column left in a 1440 window (F4). |
| Integrity and UX clarity | 3 | One coherent poster look, one orange action, plain honest copy. Held back by F3 and F5 and by little reward after a save (see the emotional read). |
| **Total** | **17 of 20** | "Good" (14 to 17), top of the band. |

## Measured table (375 px light unless noted; 1440 gave the same counts)
| Screen | Contrast fails (AA) | Text under 7:1 (normal) | Targets under 64 / 44 / 24 px | Unnamed or unlabelled | Headings | Focus stops, no ring | CLS (3 runs) | Real console errors |
|---|---|---|---|---|---|---|---|---|
| Home, out or in | 0 | 0 | 0 / 0 / 0 (6 targets) | 0 | h1, h2 | 6, 0 | 0.0008, 0, 0 | 0 |
| Sign in | 0 | 0 | 0 (3) | 0 | h1 | 3, 0 | 0, 0, 0 | 0 |
| Tell a story (empty, typed, listening, no speech) | 0 | 0 | 0 (9) | 0 | h1, h2 | 5, 0 | 0 to 0.0014 | 0 |
| Open story | 0 | 0 | 0 (14) | 0 | h1, h2, h2 | 13, 0 | 0, 0, 0 | 0 |
| My stories (list, empty, error, undo) | 0 | 0 | 0 (4 to 7) | 0 | h1, h2 | 4 to 7, 0 | 0 to 0.0074 | 0 |
| Account | 0 | 0 | 0 (4) | 0 | h1, h2 | 4, 0 | 0.0012 x3 | 0 |
| Delete account | 0 | 0 | 0 (4) | 0 | h1, h2, h2 | 4, 0 | 0, 0.0272, 0 | 0 |
| Unknown address | 0 | 0 | 0 (7) | 0 | h1, h2 | 7, 0 | 0.0008 x3 | 0 |
Notes before quoting:
- 219 text nodes checked at 375 light. Worst ratio 4.79 (day) and 5.14 (night) belongs to large bold text, which needs 4.5. All normal text meets the project's 7:1 floor. Gradients are not computed (none found on text).
- Type scale: 4 sizes (18, 20, 24, 32 px) on every screen; smallest text 18 px. Colour count 6 to 9 per screen.
- Console: 3 "Failed to load resource" lines (Sign in 401, open story 404, My stories 500) come from the stub server or my forced 500 on purpose. Not defects.
- CLS is one fixture, instant stub answers, three runs; real network will differ. Good is under 0.1.
- Tab walk: up to 40 Tab presses per screen, `outline` or `box-shadow` read on each stop; 0 stops without a ring at 375 and 1440, skip link included.
- The My stories "empty" screenshot still shows a device-kept draft ("Waiting to be saved online") because my earlier states left words in local storage. The repo's own `empty_state` test covers the true empty picture (tested 12-14). The "typed" text is doubled for the same reason. Fixture artefacts.

## Findings
| Id | Tag | Where | Measured | Fix direction |
|---|---|---|---|---|
| F1 | P1 | Tell a story, text size 200% at 375 px | Year field (`.field__input`) right edge at 476 px in a 375 px window: 101 px of sideways scroll. Home and My stories at 200%: 0 px. `zoom200-entry-375.jpg` | The CLAUDE.md floor says text to 200% without breakage. Let the field and its row shrink (`min-width: 0`, `max-width: 100%`) and re-run the 200% check on every screen. |
| F2 | P2 | Text size control | `setTextSize` is called only from `screens/gallery.js`, which is added only on localhost (`app.js`). No visitor can reach the 100, 150, 200% buttons. Browser zoom still works (sizes are rem). | Put the three buttons on Account or a small "Larger text" control on Home; test with F1 fixed. |
| F3 | P3 | Voice buttons, Tell a story | Speak and Done sit at about 120 px wide beside a full-width Read aloud (read from `entry-voice-on-375.jpg`, not computed). Two siblings, two widths. | Same width for both voice buttons. |
| F4 | P3 | 1440 layout | Content is a 910 px framed column (frame x 265 to 1175 in `home-in-1440.jpg`); header puts Language and Sign in mid-row and "Version rev0" under Language. Equal desktop target in CLAUDE.md. | Right-align header tools; use the width for a two-column story and timeline later. |
| F5 | P3 | Unknown address (`#nope`) | Shows Home with no message (7 targets); `app.js` falls back by design. A mistyped or old link looks like a working page. | A short "That page is not here" line above Home. |
| F6 | P3 | My stories | The list heading "My stories" is followed by a second heading "My story" (collection title) before the first card. | Hide the collection title when there is one collection. |

## What works well
- Every one of 80 combinations: 0 px sideways scroll (default text size), 0 targets under 64 px (the floor is 64; WCAG asks 24, Apple 44), safe-area insets leave the content clear (`*-375-safe.jpg`).
- One orange action per screen; delete is crimson and "Keep my account" is the same size as the danger button, no timer, no typing barrier (`account-delete-375.jpg`).
- Error and offline states speak plainly ("We could not reach the server. The stories saved on this device are shown.") and keep the person's words.
- The listening state shows the live words ("Hearing: ...") and the button turns to Done; silence never ends it.
- Dark is a real navy poster, stripes lighten, orange kept (`home-in-1440d.jpg`).

## Leaders compared
Opened today (2026-12-16, public pages, read by an agent; no bot check bypassed): Day One home, StoryWorth welcome page, Signal home. Quotes under 12 words.
| Leader | Compared | What it does | be4now now | Taken |
|---|---|---|---|---|
| Day One (journaling) | Home | Headline "Your journal for life", one main button "Download now", store badges | Emblem, "Tell a story", "My stories", today's question: 4 controls, no store clutter | Keep one dominant action; Day One's page sells, ours starts writing at once (better). |
| StoryWorth (legacy gift) | Home and flow | Banner "holiday sale ENDS dec 25th", a countdown, "up to $20 off", Buy Now. 12-14 numbers: 20 type sizes, 48 of 64 targets under 44 px | 4 type sizes, 0 targets under 64 | The weekly question idea (our question of the day). Refuse the countdown and sale pressure. |
| Signal (privacy tone) | Home | "Speak Freely", "Get Signal", plain declarative promises, a donation banner with no deadline | The voice note says plainly that some browsers send voice to the browser maker and "Nothing is recorded or kept by us" | Signal's tone is the model: say the fact, no fear, no legalese. Keep it on every screen that touches a third party. |
Not opened today (ESTIMATED): Apple Journal and Remento flows.

## Emotional and engagement read (feeds the later design, gamer and psychology review)
- Rewarding: the poster look is warm and calm; one big orange "Tell a story"; the keyboard is already in the writing box (3 taps from Home to a saved story, 12-14 test); "A year is enough" lowers the bar; "Tell another story" after Save.
- Feels like work: the date block (year, month, day) comes after the story and is three fields; the Save result is a flat status line with no moment of "done, it is kept" (no count, no picture); Photos says "Save the story first" before it offers anything. Sign-in is "unavailable" on production (SCORE C11), so a first visitor cannot keep anything beyond the device.
- Pressure and dark patterns: none found. No streaks, counters, badges, timers, push or reminder code (grep of `site/js` for streak, badge, reward, remind, notif: 0 hits). Delete has no confirm-shaming. The one watch item is "Today's question": fine as an invitation, but it becomes a daily obligation if streaks are ever added. Recommend a written rule: no streaks, no loss framing.
- Missing reward, not a harm: nothing shows what has been built (a count of stories, a shelf). The keepsake slices are not built (5 of 29 live).

## Screenshot paths (`docs/audit-shots/`, 44 JPEG, 4.0 MB, quality 55)
Naming: `<screen>-<375|1440>.jpg` light; add `d` for dark (`-375d`); `-375-safe` has the iPhone insets. 375 light files are full page (to 4,000 px); others are the first screen.
- Home: `home-out-375`, `home-out-1440`, `home-in-375`, `home-in-1440`, `home-in-375d`, `home-in-1440d`, `home-in-375-safe`
- Sign in: `signin-out-375`, `signin-out-1440`; Gallery (dev only): `gallery-out-375`, `gallery-out-1440`
- Tell a story: `entry-empty-375`, `-1440`, `-375d`, `-375-safe`; `entry-typed-375`, `-1440`; `entry-voice-on-375`, `-1440`, `-375d`, `-375-safe` (listening); `entry-voice-none-375`, `-1440` (no speech engine); `entry-open-375`, `-1440`, `-1440d`
- My stories: `timeline-list-375`, `-1440`, `-375d`, `-375-safe`; `timeline-empty-375`, `-1440`; `timeline-error-375`, `-1440`; `timeline-undo-375`, `-1440`
- Account: `account-375`, `account-1440`; `account-delete-375`, `-1440`, `-375d`
- Unknown address: `notfound-375`, `notfound-1440`; 200% text: `zoom200-entry-375`

## Limits and UNKNOWN
Not measured: a real phone, a screen reader, a real network (CLS and speed), Hebrew and right-to-left here (the repo's `run.py` covers it, 614 checks), photo upload (covered by `photo_flow.py`), the real speech engine (fake used), Sign in beyond its first screen, and any live page. Run once; CLS three runs per state.

## Suggested next slices (owner decides)
1. B4-UI-ZOOM: F1 and F2 (200% overflow, reachable text size control), then re-run the 200% check on all screens.
2. B4-UI-POLISH: F3 to F6 together with the wider desktop layout.
3. B4-REWARD (design first, owner picks from mock-ups): a calm "kept" moment and a story count, with the no-streaks rule written into `docs/plan/design.md`.

## Fixed 2026-12-16
F1 (year field at 200%: 0 px sideways scroll on Home, Tell a story, My stories, Sign in, English and Hebrew) and F2 (text size buttons now on Home, in the footer) are fixed in the a9 PR.
