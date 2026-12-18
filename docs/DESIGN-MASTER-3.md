# be4now: DESIGN MASTER, part 3 of 4 (sections 6 and 7: skills and knowledge, ordered plan)

Parts: [DESIGN-MASTER.md](DESIGN-MASTER.md), [DESIGN-MASTER-2.md](DESIGN-MASTER-2.md), [DESIGN-MASTER-3.md](DESIGN-MASTER-3.md), [DESIGN-MASTER-4.md](DESIGN-MASTER-4.md)

## 6. Skills and knowledge learned

- **"All guards passed" is not proof.** On 2026-12-17 all suites were green while the desktop Home was broken and a story could be erased. The guards checked no desktop first view and
  `story_flow.py:105` read a button label and never tapped it. Cure: a first-view check across 375 to 1920 px, en and he, 100 and 200 percent; tap real controls. (`AUDIT-2026-12-17.md`, `HANDOFF.md`)
- **A fresh critic beats a builder's self-score.** The audit's own earlier C12 of 9 became 4 once desktop and side-by-side shots were taken.
  Score the lower of two readings. (`AUDIT-2026-12-17.md`; shared plan report section 1, one source, video numbers ESTIMATED)
- **Compare with leaders by numbers and by picture.** Numbers alone (2026-12-14) overrated. The 2026-12-17 side-by-side: StoryWorth 24 of 38 targets under 44 px and 13 sizes; Signal 3 of 10 and 5 sizes; be4now 0 of 8 and 3 sizes.
- **Sound design from a minimal system:** 4 type sizes, 6 to 9 colours per screen, 0 raw colours outside `tokens.css`, 0 targets under 64 px, 0 contrast failures. This earned 17 of 20 on 2026-12-16 and is the base to protect.
- **200 percent text is a layout test**: put `min-width: 0` and `max-width: 100%` on fields and their row; re-run the check on every screen. (F1)
- **Container queries in rem** keep a header side by side only when it fits at the chosen text size. (B4-DESKTOP-FIX)
- **Honest first screen:** Day One sells, StoryWorth says the result first and adds pressure (reject), Signal says one sentence. Be4now's edge is that it starts writing at once.
- **Honest interface:** never promise what is not live; signed-in half of the network claim is UNKNOWN until measured.
- **Machine load distorts browser suites** (4 cores, load 95 to 910 failed runs). Wait for the load to drop; one Chrome proof at a time. (`audit-2026-12-17-detail.md`, `HANDOFF.md`)
- **Tools:** `scripts/screens/run.py` (stub server, 694 checks), `axe_test.py` (155), `first_view_test.py`, `story_flow.py`, `update_test.py`, `scripts/live_check.py` (use `/usr/bin/python3`).
  Evidence: Lighthouse 13.7.0 phone, signed-out Home median 100, LCP 926 ms (one run 75 on a slow CPU); CLS worst 0.0272 across 48 readings.
- **The shared leaders report is private:** copy nothing from the workspace `reports/` folder into this public repository (brief 5e). The repo is reported PUBLIC by GitHub as of 2026-12-18 though the project file speaks of a private one (shared plan report; not verified here).

### Conflicts (newest wins)
- C12: 9 on 2026-12-14 (`SCORE-2026-12-14.md`, `design-review-2026-12-14.md`) versus 4 on 2026-12-17. Use 4.
- C2 accessibility 10 (2026-12-14) versus 6 (2026-12-17). Use 6. Overall 5.9 versus 4.8: use 4.8.
- `design-review-2026-12-14.md` says "10 of 10 points met"; `AUDIT-2026-12-17.md` says 4 of 10 (type scale, colour hierarchy, alignment, same look, icon, loading not met). Use the 2026-12-17 count.
- "Alignment: Home footer left aligned" (2026-12-14) versus "alignment uneven" (2026-12-17): different screens; both open.
- Day One: "bot check, not captured" (2026-12-14 and 12-17) versus "Day One home read" (2026-12-16 audit, by an agent). Treat Day One as only partly read.
- Repository private (project file) versus public (shared plan report 2026-12-18). Newest wins; unverified here.
- `HANDOFF.md` lists B4-CLEAR-ERRORS as next; the shared plan report lists it shipped (PR 140). Use shipped; confirm with `git fetch` and `git log`.
- `docs/DESIGN.md` status "Not done: vendored axe-core" versus `AUDIT-2026-12-17.md` axe 155 of 155 in CI. Axe is now in CI; the old line is stale.
- Region: `decisions.md` row 1 says WEUR automatic placement; `privacy-design.md` says UNKNOWN and not verified. Use UNKNOWN.

## 7. Plan: ordered slices

Always Sonnet, medium (decision D3 of the 2026-12-09 audit) unless a row says otherwise. One slice per session, own worktree, branch, local guards first, one push. Stacked, never parallel,
for slices touching shared files: `site/sw.js`, `site/asset-manifest.json`, `site/_headers`, `PLAN.md`, `HANDOFF.md`, `guards.yml`, `test_api.py`, `migrations/` (next number 0009 ESTIMATED from "0003 to 0008 not live"; verify), `functions/_lib/entries.js`,
and (per brief 5e) `site/js/screens/home.js` with `site/css/app.css`.

| Id | What | Done when | Status |
|---|---|---|---|
| B4-DESKTOP-FIX | Repair desktop Home header | `first_view_test.py` 121 of 121; live 24 of 24 | DONE 2026-12-17, PR 137 |
| B4-TWO-STORIES | Second story never replaces the first | `story_flow.py` proves it signed out and offline | DONE 2026-12-17, PR 139 |
| B4-CLEAR-ERRORS | Date errors tied to fields, screen titles, focus, honest sign-in text, refused storage never says saved | tests for each; criterion in `PLAN.md` | DONE per shared plan (PR 140); verify live |
| B4-DESIGN2 | Home redesign inside the poster look (audit fix 6, Home part) | critic 85 of 100 or more at 375 and 1440, day and night, en and he; PR merged on green CI; live Home checked; `live_check.py` passes; this file records leaders taken | PLANNED, brief written, no session |
| B4-DEVICE-DOWNLOAD | Download the words kept on this device without sign-in (audit fix 7) | file downloads without account; text says so | NOT STARTED, ID suggested (ESTIMATED name) |
| B4-VOICE-PRIVACY | Dictation on device only, or a yes per use (fix 5) | per owner choice; screen text matches code | BLOCKED on owner decision 1 |
| B4-UI-POLISH2 | Interview hierarchy, outline delete, microphone icon, equal widths, main button in view on story and interview screens | critic and `first_view_test.py` extended; 375 x 812 shows main button | NOT STARTED |
| F4 / B4-DESKTOP-2COL | Two-column story and timeline at 1440 | 1440 uses width; 0 sideways scroll | BACKLOG |
| B4-REWARD | Calm "kept" moment and story count, no streaks; owner picks from mock-ups; rule written into `docs/plan/design.md` | owner picks; critic 85 | NOT STARTED (design first) |
| Slice 17 | Example and tutorial | fresh profile reaches first interview question in 2 taps; tutorial reads itself aloud | PLANNED |
| B4-WRITER | "Writer decides", removal requests, "Stories about me" screen | access tests cover every state | PLANNED, waits for owner answers |
| B4-NAME | Choose new name, rename every screen and manifest | owner picks (shortlist: `research/naming-shortlist-2026-12-15.md`, recommended TellBeacon per `HANDOFF.md`) | WAITS FOR OWNER |
| Slice 16 | Translations, 11 languages, native review | per `plan/languages.md` | PLANNED |
| Slice 23 | Feels like home | per slice file | PLANNED, may move after launch |
| VoiceOver walkthrough | slices 4, 10, 21 | recorded | NOT DONE (owner part, a13) |

Control-room order still open after B4-CLEAR-ERRORS (`HANDOFF.md`): a10 photo Undo and timeline, a4 slice 17, a5 slice 19 code, a6 slice 23, a8 slice 18 retry, a7 slice 16 draft files, a12 B4-BACKUP-BUILD code, a11 B4-M1 cleanup last.
Design slices run after Zimpost and Mekonging, Better Volunteer, ZimplyTax in the owner's site order (shared plan report, section 7; be4now fifth). The owner can change the order.
Verification list for every UI slice (brief 5e): `python3 scripts/check.py`; `jsc -m` on edited JS; `axe_test.py` zero violations; `first_view_test.py`; `story_flow.py`, `clear_errors_flow.py`, `update_test.py` green; layout shift under 0.1 on Home, 3 runs; every Markdown file at or under 12,000 bytes.
Never: live database or R2 writes, deleting any branch or worktree, any rename, outside connectors, secrets or personal data.

