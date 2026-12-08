# Handoff: 2026-12-08 (B4-P15)

## Shipped
- B4-P15 | `claude/b4-p15-sessions-017daa` | PR 102: foreign ids answer 404 (POST /api/entries was 409), sign-in rotates the
  session, `rotateSession` for privilege changes, idle 7 days and absolute 30 days in code. `docs/sessions.md`.

## Verified
- `python3 scripts/check.py` 10 of 10; `scripts/test_session.mjs` (26 checks) and `scripts/test_ids.mjs` (18 checks) pass locally.
- NOT verified locally: `scripts/test_api.py` and the sign-in screen at 375 px and desktop: wrangler hangs silently on
  this machine today (even `d1 migrations apply --local`). CI runs `test_api.py`.

## Open
- No endpoint changes privilege yet: B4-WRITER, B4-VAULT and B4-HELPERS must call `rotateSession`.
- Residual: POST with a free client id succeeds, a taken one gives 404 (probe of a random id; see `docs/sessions.md`).
- No owner step. No migration.

---

# Handoff: 2026-12-08

## Shipped
- B4-CONSENT-TEXTS (PR 100, merge db78784) and B4-TERMS (this PR): hidden drafts `plan/consent-drafts.md`,
  `plan/privacy-draft.md`, `plan/terms-draft.md`, shown by `tools/privacy-preview/?doc=privacy|terms|consent`. Owner file:
  `reports/week-2026-12-08/legal-interview/b4-texts-plain.md`; desk entry written. Public server answers 404 on every draft.
  Gap found: a soft-deleted story is never erased by itself, so the 30-day promise needs a purge job (not written as a promise).
- B4-PRIVACY (design only) | `feat/b4-privacy-design` | PR 98: `docs/privacy-design.md`, `docs/privacy-signal.md`,
  `docs/privacy-sources.md`; owner answers L1 to L4 in `docs/plan/decisions.md` and `docs/plan/interview-2.md`;
  privacy build slices listed in `docs/PLAN.md`; conflict in `docs/plan/legal-answers.md` marked resolved by L3.
- Earlier today on main: B4-P5 rate limit (PR 92), B4-P6 sign-out clears drafts (PR 93), B4-P9 real 404 (PR 94),
  B4-P8 export, account delete and delete for good (PR 96), B4-BACKUP plan (PR 97). See `git log`.

## Verified
- `python3 scripts/check.py`: 10 of 10 green after the rebase on B4-P8. Each new docs file under 12,000 bytes
  (10,771, 8,511, 5,805). No em dashes in the diff. CI guards on PR 98.
- Sources: spot checks of S1, S18, A1, H1, H3, H20 opened and matched. The Auth0 thread on moving a tenant answered
  404, so "a tenant region cannot be moved" is ESTIMATED.
- No screen changed, so no 375 px run was needed.

## Not done / known issues
- Nothing was built. The six privacy slices (B4-REGION, B4-ENCRYPT, B4-AI-CONSENT, B4-WRITER, B4-VAULT,
  B4-HELPERS) are planned only and wait for the owner's answers.
- Facts the repo cannot prove are UNKNOWN in the design: R2 location, D1 placement (notes say WEUR), the Auth0
  tenant region, Web Analytics state, log retention.
- The approval-first wording still stands in `product.md`, `data.md`, `editing.md`, `architecture.md` and slice
  21; `CLAUDE.md` carries a one-line pointer. Slice B4-WRITER rewrites them.
- Owner steps still open from earlier sessions: production migrations 0003 and 0004 (only with the owner's yes in
  that session), sign-in provider steps. All in `docs/OWNER-STEPS.md`.

## Open decisions (need the owner)
Written to `reports/owner-desk-2026-12-08.md`, section "be4now B4-PRIVACY".
1. Storage option A, B, C or D | technical recommendation: C, built as B first.
2. Writing helper and speech: as planned, each time, phone only, or not at all | technical recommendation: each time.
3. Region: EU only, automatic with a note, or ask counsel | legal item, no recommendation.
4. Removal request: hidden at once, writer decides, or deleted | legal item, no recommendation.

## Next session prompt
> Model: Sonnet. Effort: medium.
> Open in: /Users/zim/Claude Code/time-capsule.
> Read CLAUDE.md and docs/HANDOFF.md. Run /slice for the next open item in the "Audit of 2026-12-08" section of
> docs/PLAN.md (B4-P4, separate preview and production bindings, unless already merged). If the owner has
> answered privacy question 3, B4-REGION may go first instead.
> Done when: that slice's PR is merged with CI green. Out of scope: any privacy build slice whose owner answer
> is still open; any live database, DNS or account change without the owner's yes.
