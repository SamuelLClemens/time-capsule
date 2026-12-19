# Documentation map

Every file under `docs/` is listed here with what it holds. Read only the files a task names, and find a
section with grep before opening a whole file. The `docs` guard keeps each Markdown file at or under 12,000
bytes (about 3,000 tokens), and it fails when a file is missing from this map.

## Start here
- `HANDOFF.md`: where the last session stopped, the open decisions, and the prompt for the next session.
- `PLAYBOOK.md`: the project's working tool, loaded every session: read map, checks, release, traps and the keep list.
- `PLAN.md`: the slice list with each slice's status, and links to every plan part.
- `update-delivery.md`: how an update reaches a phone, what keeps saved data safe, which test proves what, start addresses ever shipped.
- `OWNER-STEPS.md`: the walkthrough for every open owner step (analytics off, cache, database migration, sign-in, idle worktrees).
- `audit-2026-12-05.md`: the full audit of 2026-12-05: scores, measured findings, fixes, and what needs the owner.
- `AUDIT-2026-12-17.md`: the newest audit: 16 scores (4.8), five worst findings, leaders side by side, ten ranked fixes; numbers in `audit-2026-12-17-detail.md`; shots in `audit-shots/2026-12-17/`.
- `DESIGN-AUDIT-2026-12-16.md`: scored design and UX audit with measured findings, leader comparison, emotional read; shots in `audit-shots/*` (44 small JPEGs).
- `AUDIT-2026-12-09.md`: Score 1 (6.15 of 10), the 29-slice plan, the empty Build log and Score 2.
- `plan/plan-to-9-2026-12-14.md`: the Fable plan to 9 on all 16 criteria, build order and owner list.
- `SCORE-2026-12-14.md`: the 16-criteria score, the plan to 9 and the harvest items of 2026-12-14.
- `MEASURE-2026-12-15.md`: first-run taps, dead code, duplicates and the live network log against the privacy draft.
- `DESIGN-MASTER.md` (parts 2 to 4: `DESIGN-MASTER-2.md`, `DESIGN-MASTER-3.md`, `DESIGN-MASTER-4.md`): the one merged design master: brand, method, per-screen decisions, open findings, plan, owner decisions, source index.
- `design-review-2026-12-14.md`: the ten-point design review at 375 px and what it fixed.
- `audit-2026-12-09-detail.md`: part 2: evidence for re-scored categories, and each slice's goal, files and dependencies.

## Plan parts
- `plan/interview.md`: the owner's answers, verbatim, rounds 1 to 7.
- `plan/interview-2.md`: the owner's answers, verbatim, from round 8. New rounds are appended at the end.
- `plan/strategy.md`: the killer feature, the pain it solves, why it is hard to copy, the claim and the
  audiences (decision 10, closed).
- `plan/costs.md`: what the project costs to build and run, with current prices and their sources.
- `plan/goals.md`: goals and non-goals.
- `plan/product.md`: what the app is made of (capture, entries, collections, keepsakes) and its rules.
- `plan/interviewing.md`: how the AI interview draws people out, reaches people who would not share, and
  handles painful topics.
- `plan/editing.md`: how stories are written and changed: the rules, the ways to edit, who may edit, and
  versions.
- `plan/architecture.md`: each architecture decision with its reason.
- `MEASURE-C1-2026-12-15.md`: four Lighthouse phone runs on production after B4-PERF, with the noise and the limits.
- `research/naming-shortlist-2026-12-15.md`: five new name candidates for the change from be4now, with domain reads, nearest names and sources; the owner chooses.
- `ROLLBACK.md`: five steps to put the last good release back, what it does to phones, and the separate database restore (owner yes).
- `backup-plan.md`: the second copy of the database and files (options, price, restore test, owner steps) and the weekly-email note.
- `plan/data.md`: the database tables, the media layout and the access rules.
- `plan/keepsakes.md`: the keepsake formats.
- `plan/accessibility.md`: the accessibility commitments, a hard requirement.
- `plan/languages.md`: the launch languages and the later ones.
- `plan/design.md`: the retro space-age poster design and its tokens, with measured contrast.
- `DESIGN.md`: style gate results: the three intensities, measured display faces, and the owner's pick (O4).
- `SUBSESSIONS.md`: one sub-session per remaining slice: model, branch, files, dependencies, parallel rules, briefs.
- `sessions.md`: session idle and absolute limits, rotation, and the 404 rule for ids (B4-P15).
- `privacy-design.md`: B4-PRIVACY design: what we hold, storage options, "Writer decides", owner questions.
- `ai-provider-facts.md`: which AI provider and region the code calls (facts only; B4-D5).
- `privacy-signal.md`: what Signal does that applies, where it does not fit, recovery, outside helpers.
- `privacy-sources.md`: every source link for the privacy design, with ids.
- `plan/legal-answers.md`: the owner's answers to the legal topics (2026-12-02), product positions only.
- `plan/security.md`: the security and privacy baseline.
- `plan/privacy-draft.md`: the hidden DRAFT privacy page (not in `site/`); the owner fills the brackets and signs.
- `plan/consent-drafts.md`: the three hidden DRAFT consent texts (story about a person, answer link, sit together); the owner reads and OKs them.
- `plan/terms-draft.md`: the hidden DRAFT terms page (not in `site/`), same rules as the privacy draft.
- `plan/guards.md`: what each guard in `scripts/guards/` checks.
- `plan/after-launch.md`: work planned after the public launch.
- `plan/legal.md`: the topics for the legal review, a launch gate. Topics only, no advice.
- `plan/decisions.md`: the open decisions, with who decides and by when.
- `plan/ideas.md`: how new ideas are kept, as `idea` issues, until the owner moves one into a slice.
- `plan/slices/*`: one file per slice, with its status, the parts to read, the files, the owner's steps, the
  done-when and the verification. `PLAN.md` lists them in order.

## Research
- `research/naming.md`: the name shortlist and the domain checks.
- `research/auth-providers.md`: hosted sign-in providers compared for slice 6, with sources, a recommendation and the owner steps.
- `research/sign-in-owner-steps.md`: how slice 6 sign-in works, the security scan, the tests, and the owner steps for Auth0.
- `research/speech-engines.md`: speech-to-text and read-aloud engines for slice 8, with a listening-test script.
- `research/email-providers.md`: transactional email providers compared for the weekly question (slice 22), with sources and owner steps.
- `research/competitors/README.md`: the competitor summary, strengths, threats, what it means for us, the
  method and the unknowns.
- `research/competitors/memoir.md`: memoir and life-story services.
- `research/competitors/care.md`: human-led and care services.
- `research/competitors/journals.md`: journals and family apps.
- `research/competitors/matrix.md`: 12 products scored on 23 capabilities, round 7.
- `research/competitors/entrants.md`: products new in 2025 and 2026, and prior art for the round 7 ideas.
- `research/competitors/landscape-2026-11.md`: the 2026-11-30 refresh: new candidates, the cross-relative test,
  substitutes, and the be4now name and domain check.
- `research/competitors/reviews.md`: what users of rival products praise and complain about.
- `research/competitors/a11y-languages.md`: measured contrast, tap targets and languages on 8 rival sites.
- `research/competitors/photobooks.md`: photobook makers and personalised comic books.
- `research/competitors/positioning.md`: verified gaps and three supporting claims; the lead is in `plan/strategy.md`.
- `research/competitors/pricing.md`: what rivals charge, with ranges and medians, and what that suggests.
- `research/competitors/travel.md`: travel trackers with books.
- `research/competitors/platforms.md`: free features built into Google and Apple products.
- `research/competitors/sources.md`: every source, with the date it was read.
- `scripts/live_check.py`: read-only live check (status, 9 headers from `site/_headers`, 404s, redirects, console errors with other hosts blocked); expected last line `LIVE-CHECK host=www.be4now.com checks=24/24 headers=9/9 console_errors=0 result=PASS`; `--json` for comparing runs.
