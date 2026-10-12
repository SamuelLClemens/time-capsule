# Handoff — 2026-10-12

## Shipped
- Round 7 competitor analysis on `docs/competitor-analysis-r7` (PR open; the owner merges): `matrix.md` (12
  products by 23 capabilities), `entrants.md` (20 new products and prior art for the round 7 ideas),
  `reviews.md` (about 683 reviews), `a11y-languages.md` (8 rival sites measured), and `positioning.md`
  rewritten around six verified gaps. `docs/README.md` maps the new files.
- Idea issues #45 (answer on paper), #46 (consent before anyone is contacted) and #47 (a family word list for
  translations); the owner accepted all three for the launch.
- The owner's answers are in `docs/plan/interview.md` (round 7); decision 10 is reworded in `decisions.md`.

## Verified
- Four Sonnet agents drafted the files; the session re-read the decisive sources: StoriedLife, Meminto, Told's
  security page, TellMel, Heirloom4Life, Said & Saved, Prisidio, the second "Told" app, and Storyworth's first
  Trustpilot page. Corrections made: StoriedLife's right-to-left and whole-book translation, TellMel's language
  list, Heirloom4Life's Hebrew evidence, Storyworth's 35 call languages, and an App Store "Told" that is a
  different product (Told: Shared Journaling).
- The measurement script was re-run on Told and StoriedLife with the same figures; our slice 1 Home measured
  AA 100%, AAA 100%, smallest text 20 px, no target under 44 px (a 4-element skeleton, so not like for like).
- All 7 guards pass; every research file is under 12,000 bytes, with no em dashes or curly quotes.

## Not done / known issues
- Review counts come from a sample weighted to 1 to 3 stars: they show the mix of complaints, not frequency.
- Reddit was unreachable for the agents; rows marked (s) in `entrants.md` rest on search snippets.
- The round 7 features and ideas #45 to #47 are accepted for the launch but not yet planned as slices.

## Open decisions (need the user)
1. Decision 10: the killer feature (a real pain, hard to copy), then the claim and the first audience. The
   owner ruled out languages and price as the lead, because a rival can copy them in days.
2. The name (issue #4): a naming session after the strategy, then Cloudflare (#42).
3. Unchanged: data location (#3), the legal topics (#5), the help list (decision 9).

## Next session prompt
> Open a new session in /Users/zim/Claude Code/time-capsule on Opus. Read CLAUDE.md, docs/HANDOFF.md,
> `docs/research/competitors/positioning.md` and `reviews.md`; open the other research files only by grep.
> Strategy only, no code. Find the killer feature (decision 10): (1) list the top pains from `reviews.md` and
> the gaps in `positioning.md`, with who feels each and the evidence; (2) generate candidate features for the
> worst pains; (3) score each on pain severity, uniqueness (checked against `matrix.md` and `entrants.md`), what
> a rival would need to copy it (data, a family network, trust, interviewing craft, not hours of code), fit
> with the plan, cost in slices, and risk (legal, the accessibility floor, the never-invent rule); (4)
> interview the owner in batched forms until one is chosen.
> Done when: `docs/plan/strategy.md` (under 12,000 bytes, listed in `docs/README.md`) names the killer feature,
> the pain it solves, why it is hard to copy, the claim it makes possible and the first audience; decision 10 is
> closed; the owner has confirmed it in a form.
> Out of scope: code; planning slices (the session after plans the round 7 features, #45 to #47 and the killer
> feature as launch slices).
