# Handoff — 2026-10-12

## Shipped
- Strategy session on `docs/strategy` (PR open; the owner merges). Decision 10 is closed.
  - `docs/plan/strategy.md`: the lead feature is the interviewer that knows your family, with the claim "It asks
    the questions only your family could ask". It also records the pain, why it is hard to copy, prior art,
    scores, the audiences in order and the risks.
  - `docs/plan/costs.md`: costs before launch, fixed and per family, with scenarios and the round 8 cost
    decisions.
  - `docs/plan/interview-2.md`: the round 8 answers, verbatim.
  - Updated: goals, positioning, decisions, legal (five new topics), the docs map and `PLAN.md`.
- Issues: #49 (the lead feature); ideas #50 (linked life stories and sharing per person), #51 (vaults), #52
  (places), #53 (newspaper article and a person's history keepsakes), #54 (WhatsApp calls).
- PR #48 (round 7 analysis) merged; its local branch is deleted.

## Verified
- Prior art, decisive pages re-read in this session:
  - Storyworth Family Calls: a relative may ask, and a transcript is added; no live help is stated.
  - Life-Story.ai: an interviewer mode ("sit with your parent").
  - MILA: chats with each relative separately, then merges.
  - TellMel: family input at setup; one narrator per memoir.
  - TellKin: says nothing on the point.
  - Roots On Click: AI writing help; no recording.
  - Result: no product found in which one relative's told stories feed another's interview.
- Prices re-read on the vendors' pages:
  - Claude Sonnet 5.5: $2 in, $10 out, $0.10 cached. Haiku 5.5: $0.10 in, $0.50 out under 100,000 tokens.
  - Workers AI Whisper: $0.0005 a minute.
  - Twilio US: $0.0085 in, $0.0140 out, $1.15 a number.
  - Meta: "All user-initiated calls are free".
- All 7 guards pass.

## Not done / known issues
- From the research agents, not re-checked: Memoirji (search summary only), SafeBeyond, Afterlife AI, and the
  other prices in `costs.md`.
- Estimates in `costs.md`: an active family is 2 tellers doing 4 interviews of 20 minutes a month; the UI is
  8,000 words. Unknown: WhatsApp rates for calls we start, Lulu and Mixam print prices, return postage.
- Gathering capture (many voices at a meal) is unique so far but deferred: the owner focuses on one teller.

## Open decisions (need the user)
1. The name (#4, slice 2): the next session. Then Cloudflare (#42), then the planning session.
2. Unchanged: data location (#3), the legal topics (#5, now 27 topics), the help list (decision 9).

## Next session prompt
> Open a new session in /Users/zim/Claude Code/time-capsule on Opus. Read CLAUDE.md, docs/HANDOFF.md,
> `docs/plan/slices/02-name-and-domain.md`, `docs/research/naming.md` and the first two sections of
> `docs/plan/strategy.md`. Run /slice for slice 2: the name and domain (#9, #4). The name should carry the claim
> ("It asks the questions only your family could ask"): family, asking, telling, keeping. It must work in
> Hebrew and Arabic as well as English, avoid "Time Capsule" (an Apple product name) and rivals' names
> (Told, Storyworth, Remento and the others in `docs/research/competitors/`), and have an available .com.
> Generate candidates, check them with `scripts/domain-check.py` (RDAP, dated), interview the owner in batched
> forms, and record the result in `docs/research/naming.md`.
> Done when: the owner has chosen a name in a form, the domain is available by RDAP, and the trademark check is
> listed for the legal contacts. The owner registers the domain.
> Out of scope: Cloudflare (#42, the session after) and planning the launch slices (#49 to #54, #45 to #47).
