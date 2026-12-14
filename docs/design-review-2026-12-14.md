# Design review, 2026-12-14 (B4-LEADER, part 1)

Criterion C12 (ten points, one each). Measured on the screen tests' invented data at 375 px, day and night, headless
Chrome (`scripts/screens/run.py` harness). Screenshots are kept outside the repository. The named leader for the side-by-side
is Day One for polish and StoryWorth for the audience; their screens were NOT captured yet (part 2), so the score is capped at 7.

| # | Point | Result | Measured |
|---|---|---|---|
| 1 | Type scale | met | 4 sizes on every screen (18, 20, 24, 32 px), all from tokens |
| 2 | Spacing rhythm | met | 4 and 8 px steps (4, 8, 12, 16, 24, 32); two stray values (7.5 and 10 px) left to check |
| 3 | Colour hierarchy | met | one sun orange action colour, stripes never orange, red only for danger |
| 4 | Contrast | met | `contrast` guard in `check.py`, day and night |
| 5 | Alignment | was missed, fixed | Home footer had "Sign in" pushed to the right edge; now left aligned like the rest |
| 6 | Same look on every screen | met | 5 signed-in and 2 signed-out screens share frame, stripes, buttons |
| 7 | Icon style | met | one emblem style; every control has a text label |
| 8 | Empty states | partly | timeline shows a plain line of text, no picture or next step |
| 9 | Loading states | was missed, fixed | Stories list now says "Loading your stories..." until the list arrives |
| 10 | Touch feedback | met | `.btn:active` scales to 0.97, reduced motion respected |

Points met after this slice: 9 of 10 (empty states partly). With no leader side-by-side, C12 is scored 7, not 9.
Part 2 (B4-LEADER-2): capture the two leaders at 375 px, compare, and give the empty state a picture and a next step.
