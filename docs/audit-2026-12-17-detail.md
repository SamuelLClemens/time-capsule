# be4now audit 2026-12-17: measured evidence

Evidence behind `AUDIT-2026-12-17.md`. All read on 2026-12-17, `main` at 0c96231 (the live release). Live reads were GET and
HEAD only; nothing was typed or submitted on the live site.

## Speed (C1): Lighthouse 13.7.0, phone preset, www.be4now.com, signed-out Home, 02:48 to 02:50 UTC
| Run | Performance | Accessibility | LCP | TBT | CLS | CPU index |
|---|---|---|---|---|---|---|
| 1 | 75 | 100 | 927 ms | 1,298 ms | 0.0008 | 579 |
| 2 | 100 | 100 | 925 ms | 49 ms | 0 | 389 |
| 3 | 100 | 100 | 927 ms | 0 ms | 0.0008 | 373 |
| 4 | 100 | 100 | 924 ms | 0 ms | 0.0008 | 650 |
| Median | 100 | 100 | 926 ms | 24 ms | 0.0008 | |

Noise: LCP spread 3 ms; score spread 25 points, from run 1 alone. Lighthouse warned in every run that this CPU is slow (load 95
to 227 on 4 cores), which can lower a score, not raise it. One build only, so no comparison is claimed. Best practices 100. The
SEO figure (63) is read with the intended `noindex` in place. Signed-in screens and a real phone: UNKNOWN.

## Headers and network (C3, C4)
`live_check.py www.be4now.com --json`: PASS, 24 of 24 checks, 9 of 9 headers match `site/_headers`, 0 console errors, 24 requests.
HSTS is `max-age=15552000; includeSubDomains`. The redirect from be4now.com to www carries no HSTS. Cloudflare adds `report-to` and
`nel`, which name one of its own addresses.

| Screen (375 px, signed out) | Requests | To another host | Cookies |
|---|---|---|---|
| Home | 24 | 0 | 0 |
| Sign in | 21 | 0 | 0 |
| My stories | 22 | 0 | 0 |
| Tell a story | 31 | 0 | 0 |
| Your data | 21 | 0 | 0 |

A page network log cannot show what the browser's own speech recogniser sends (finding 4).

## Code (C13): `scripts/measure.py static`
- `site/js`: 28 files, 3,580 lines, largest `lib/api.js` 446. `functions`: 3,902 lines, largest `_lib/entries.js` 302. CSS: 531 lines.
- Repeated blocks of 6 lines: 0. Unused text keys: 0 of 294. Unused CSS classes: 0.
- Exports no other module imports, 13: `QUESTIONS`, `PAUSE_DEFAULT`, `MAX_SIDE`, `readExif`, `stripJpeg`, `pickVoice`, `isReading`,
  `SCHEMA_VERSION`, `requestPersistence`, `isDurable`, `speechLocale`, `noteItem`, `diffView`.
- `npm audit`: 0. Dependencies: typescript 7.0.2 and wrangler 4.171.0 (4.175.0 exists), both for development only.

## Desktop Home (finding 1), title box in px
| Commit | Title | Main button starts at |
|---|---|---|
| f0405f8 (PR 131) | 227 x 48 | 288 |
| 2b140c2 (PR 132) and 0c96231 (live) | 0 x 288 | 1,218 |

Same at every width tested from 768 to 1920 px, English and Hebrew, signed in and out. Correct at 600 and 700 px.

## Tests (C9)
| Check | Where | Result |
|---|---|---|
| `check.py` | local | 12 of 12 |
| `test_api.py` | local and CI | 229 of 229 |
| `screens/run.py` | local and CI | 694 of 694 |
| `axe_test.py` | CI run 49912031188, same commit (the local run was stopped under load) | 155 of 155 |
| Story, photo, voice, interview, story AI, points | local and CI | 23, 16, 20, 73, 48, 50, all passed |
| `update_test.py` | local and CI | 28 of 28 |

The first local try of the story, photo and voice suites failed while the load was 280 to 910 on 4 cores; the same files passed
at a load of 150 to 220. The logs of the failed try were lost in a restart, so load is the likely cause, not a proven one.
