# Handoff — 2026-10-11

## Shipped
- Slice 1, skeleton deploys: https://github.com/SamuelLClemens/time-capsule/pull/41, merged as e0cbb97 (issue #8
  closed). The shell under `site/`: Home with the placeholder emblem button, stripe band and language picker;
  `tokens.css` and `app.css`; English and a Hebrew stub with `dir="rtl"`; `site/_headers`;
  `site/data/languages.json`. The guards job passed on the PR and on `main`.
- Issue #42 (`owner-action`, `blocked`) tracks the Cloudflare Pages connection and slice 1's live checks.

## Verified
- All 7 guards pass (`python3 scripts/check.py`), also in the pre-commit hook.
- Headless Chrome over CDP, with a scratch server that applied `site/_headers` (CSP enforced): 375px and
  1280px, day and night, and Hebrew at both widths. No horizontal overflow, no CSP violations, no script
  errors in any of the 7 captures.
- Emblem 192px at 375px and 256px at 1280px; label and language picker 64px high.
- 200% text size at 375px: viewport stays 375px, no horizontal scroll, emblem 199px, label wraps.
- Hebrew: `lang="he"`, `dir="rtl"`; title, tagline and picker mirror (picker at the left at 1280px).
- Picker change keeps focus on the picker, persists after reload; `?lang=` beats the saved choice; an unknown
  language or route falls back safely. Tab order: skip link, emblem, picker; focus ring 4px at a 3px offset.
- Contrast, day / night: ink 15.06 / 12.43, ink-soft 8.38 / 8.14, action label 4.79 / 5.14 (24px bold, floor
  4.5), border 4.35 / 4.94, sun 3.43 / 4.49, lowest stripe (sage) 3.54 / 5.49.
- `curl -sI` against the scratch server showed the CSP, nosniff, no-referrer, Permissions-Policy, HSTS and
  noindex headers.

## Not done / known issues
- The `*.pages.dev` URL, the PR preview URL and `curl -sI` against Cloudflare are unchecked. The owner chose to
  connect Cloudflare Pages only after the name is chosen, because the project name fixes the address (#42).
- axe-core arrives with slice 4 (`tools/axe/`), so zero serious or critical issues is not yet measured.
- The static preview (`launch.json`) sends no `_headers`, so it never exercises the CSP. A scratch server did
  it this time; a small `scripts/serve-with-headers.py` would remove the repeat work.
- The Hebrew strings are a stub; each language needs a native-speaker review before launch.

## Open decisions (need the user)
1. The order is decided: differentiation planning, then the naming session (slice 2, #9), then the Cloudflare
   connection (#42). For #42 Claude drives the owner's signed-in Chrome and limits the Cloudflare GitHub app to
   this repository; both are approved.
2. The name and domain (issue #4). The owner wants a dedicated naming session; the research is in
   `docs/research/naming.md` and `scripts/domain-check.py`.
3. Where the database and media are stored (issue #3). Recommended: ask the organization's legal contacts now;
   needed before slice 5.
4. The legal review topics (issue #5). Recommended: send them now.
5. Where the help list for someone who may harm themselves comes from (decision 9). Needed by slice 10.

## Next session prompt
> Open a new session in /Users/zim/Claude Code/time-capsule on Opus. Read CLAUDE.md and docs/HANDOFF.md.
> Planning only, no code: rank differentiating features that no competitor offers against
> `docs/research/competitors/positioning.md` and the open idea issues (`gh issue list --label idea`), check each
> against the accessibility floor and the product rules in CLAUDE.md, and file the chosen ones as idea issues.
> Done when: a ranked shortlist of at most ten differentiators, each with the competitor gap it exploits, its
> cost in slices and one risk, is in `docs/plan/ideas.md` (under 12,000 bytes) and filed as idea issues.
> Out of scope: building features, changing the slice order, anything that raises a painful topic.
> The session after: the naming session (slice 2, #9), then connect Cloudflare (#42).
