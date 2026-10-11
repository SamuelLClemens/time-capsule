# Handoff — 2026-10-11

## Shipped
- Slice 1, skeleton deploys, on `feat/skeleton-deploys`: https://github.com/SamuelLClemens/time-capsule/pull/41
  (open; the owner merges; commit 6f31e53; `Closes #8`). The shell under `site/`: Home with the placeholder
  emblem button, stripe band and language picker; `tokens.css` and `app.css`; English and a Hebrew stub with
  `dir="rtl"`; `site/_headers`; `site/data/languages.json`.
- PR #40 (interview and editing plan) was merged earlier as c994b7d.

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
- The `*.pages.dev` URL, the PR preview URL and `curl -sI` against Cloudflare are unchecked: the repository is
  not connected to Cloudflare Pages yet (an owner step). Check them as soon as it is.
- axe-core arrives with slice 4 (`tools/axe/`), so zero serious or critical issues is not yet measured.
- The static preview (`launch.json`) sends no `_headers`, so it never exercises the CSP. A scratch server did
  it this time; a small `scripts/serve-with-headers.py` would remove the repeat work.
- The Hebrew strings are a stub; each language needs a native-speaker review before launch.
- No CI result yet at hand-off; read the PR checks before merging.

## Open decisions (need the user)
1. Connect the repository to Cloudflare Pages (Workers & Pages, Create, Pages, Connect to Git; build command
   empty, output directory `site`, production branch `main`). Recommended: do it now; then re-check the preview.
2. "The best site of its kind, with features no other site offers." Recommended: one Opus planning session
   that ranks differentiators against `docs/research/competitors/positioning.md` and the open `idea` issues,
   and files the chosen ones as `idea` issues; no features are added to slice 1.
3. Where the database and media are stored (issue #3). Recommended: ask the organization's legal contacts now;
   needed before slice 5.
4. The name and domain (issue #4, slice 2). Recommended: Orbit Stories after the trademark check.
5. The legal review topics (issue #5). Recommended: send them now.
6. Where the help list for someone who may harm themselves comes from (decision 9). Needed by slice 10.

## Next session prompt
> Open a new session in /Users/zim/Claude Code/time-capsule, after PR #41 is merged. Read CLAUDE.md and
> docs/HANDOFF.md. If open decision 2 is chosen, run it first on Opus (planning only, no code). Otherwise run
> /slice for slice 3: style gate (issue #10) on Sonnet. Read only `docs/plan/slices/03-style-gate.md` and the
> parts its "Read also" line names.
> Done when: a private gallery shows three intensities on Home and a story page at 375px and 1280px, day and
> night, with titles in every launch script; two or three display faces are measured and the owner picks.
> Out of scope: sign-in, backend, AI, real content, service worker.
