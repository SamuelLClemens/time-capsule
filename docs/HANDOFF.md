# Handoff — 2026-10-12

## Shipped
- Slice 1 merged (#41, e0cbb97); its handoff merged (#43, 195deae). Cloudflare waits for the name (#42).
- On `docs/round-7-and-told` (PR open; the owner merges): the slice 1 answers and round 7 recorded verbatim in
  `docs/plan/interview.md`; Told, ToldByMe and Retold added to `docs/research/competitors/memoir.md` and
  `sources.md`; the competitor README names Told as the nearest competitor and notes ToldByMe's AAA claim;
  decision 10 opened in `docs/plan/decisions.md`.
- Standing rule from the owner: anything needed from the owner is asked in one batched interview form, as
  early as the need is known (recorded in memory and in `~/.claude/CLAUDE.md` rule 3).

## Verified
- All 7 guards pass. The changed docs are 6,845 to 9,670 bytes (limit 12,000), with no em dashes or curly
  quotes in the new text.
- Told, ToldByMe and Retold come from one read of each page on 2026-10-11; Retold from a third-party profile.

## Not done / known issues
- Told's security, privacy and blog pages are unread; its languages and accessibility may be wider than its
  home page shows.
- Round 7 is decided but not yet planned: the four new features go before launch, but no slice files exist,
  and `goals.md`, `product.md` and `PLAN.md` do not show them yet.

## Open decisions (need the user)
1. Decision 10: the one claim no other product can make, and the audience the app benefits most. The
   analysis session ranks the candidates with evidence; the owner picks in one interview form.
2. The name and domain (issue #4): a naming session after the analysis, then Cloudflare (#42).
3. Unchanged: data location (#3), the legal topics (#5), the help list (decision 9).

## Next session prompt
> Open a new session in /Users/zim/Claude Code/time-capsule on Opus. Read CLAUDE.md and docs/HANDOFF.md, then
> `docs/research/competitors/README.md` and `positioning.md`; open other research files only by grep.
> Run the round 7 competitor analysis at focused depth: four background Sonnet agents, one per area, with a
> source link on every claim. (1) A feature matrix of the 12 closest products, Told first, against every
> capability in `docs/plan/product.md` plus the four round 7 ideas. (2) A sweep for AI memoir and family-story
> products launched or in beta in 2025 and 2026 that the research lacks. (3) Review mining: what users of
> Storyworth, Remento, StoriedLife, Meminto, Told and others complain about (App Store, Trustpilot, Reddit).
> (4) Measured contrast, accessibility statements and language counts on the 8 closest competitors' pages.
> Verify every agent claim you keep against its source yourself; no accounts on competitor products.
> Done when: one file per area in `docs/research/competitors/` (each under 12,000 bytes, listed in
> `docs/README.md`); `positioning.md` proposes three one-sentence claims no competitor can make and the
> audience the app benefits most, with evidence; further unique ideas are filed as `idea` issues; and the owner
> answers decision 10 in one interview form.
> Out of scope: code; renumbering slices (the session after plans the round 7 features as launch slices).
