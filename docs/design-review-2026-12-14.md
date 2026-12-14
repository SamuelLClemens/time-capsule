# Design review, 2026-12-14 (B4-LEADER, part 1)

Criterion C12 (ten points, one each). Measured on the screen tests' invented data at 375 px, day and night, headless
Chrome (`scripts/screens/run.py` harness). Screenshots are kept outside the repository. The named leader for the side-by-side
is Day One for polish and StoryWorth for the audience; their screens were NOT captured yet (part 2), so part 1 was capped at 7.

| # | Point | Result | Measured |
|---|---|---|---|
| 1 | Type scale | met | 4 sizes on every screen (18, 20, 24, 32 px), all from tokens |
| 2 | Spacing rhythm | met | 4 and 8 px steps (4, 8, 12, 16, 24, 32); two stray values (7.5 and 10 px) left to check |
| 3 | Colour hierarchy | met | one sun orange action colour, stripes never orange, red only for danger |
| 4 | Contrast | met | `contrast` guard in `check.py`, day and night |
| 5 | Alignment | was missed, fixed | Home footer had "Sign in" pushed to the right edge; now left aligned like the rest |
| 6 | Same look on every screen | met | 5 signed-in and 2 signed-out screens share frame, stripes, buttons |
| 7 | Icon style | met | one emblem style; every control has a text label |
| 8 | Empty states | was partly, fixed | an empty stories list now shows the emblem and the next step ("Press Tell a story"); tested at 375 px day and night |
| 9 | Loading states | was missed, fixed | Stories list now says "Loading your stories..." until the list arrives |
| 10 | Touch feedback | met | `.btn:active` scales to 0.97, reduced motion respected |

Points met after part 2: 10 of 10.

## Part 2: leader comparison at 375 px (2026-12-14, measured in the browser pane with a script)
Leader: StoryWorth (welcome.storyworth.com), the closest product for the audience. Day One answered with a bot check
(HTTP 403) and was not captured; no check was bypassed. A screenshot of the leader failed (the pane was hidden), so the
comparison is by numbers read from the page.

| Measure at 375 px | StoryWorth | be4now |
|---|---|---|
| Font sizes in use | 20 | 4 |
| Smallest text | 12 px | 18 px |
| Links and buttons under 44 px tall | 48 of 64 | 0 |
| Links and buttons under 64 px tall | 63 of 64 | 0 |
| Sideways scroll | 0 px | 0 px |

be4now is more consistent and larger by its accessibility floor. What it lacks against the leader is content (photos of real
use, a first-run story), which belongs to the feature slices. C12 is scored 9: one leader, numbers only, no side-by-side screenshot.
