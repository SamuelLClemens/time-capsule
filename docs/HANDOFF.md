# Handoff - 2026-12-05

## Update (master session, owner-steps and audit items)
- Merged: PR 85 (`docs/OWNER-STEPS.md`, the walkthrough for every open owner step), PR 86 (ID token now checks
  `azp`, `iat`, `nbf`; audit S7; 6 new checks in `scripts/test_oidc.mjs`), PR 87 (the dev gallery is no longer
  precached; audit C6; release `2c62e77bd5f5`). `check.py` 10 of 10 on each; CI green on each.
- Live after the deploy: release `2c62e77bd5f5`; `/api/health` answers 200 `{"ok":true,"db":"ok","bucket":"ok"}`;
  `/` and `/api/health` each carry all 8 headers (HSTS, CSP, COOP, CORP, Permissions-Policy, Referrer-Policy,
  X-Content-Type-Options, X-Frame-Options); `/api/me` 401 signed out; `noindex` kept on purpose until slice 25.
  No screen changed, so no new 375 px or desktop run was needed.
- Not built, and why: slice 8 (Voice) waits for the owner's engine decision after the listening test
  (`docs/research/speech-engines.md`) and approval of any new data processor; its done criterion needs a real
  phone. Slices 9 to 25 follow the build order and were not started (weekly usage limit). Audit C4 (screen tests in
  CI) and C5 (vendor axe-core, a download the owner approves first) stay open.
- Owner steps: all in `docs/OWNER-STEPS.md`.

## Update (slice 7, entries screens)
- Branch `feat/slice-7-screens`, PR closes #14. The server part was PR 82; this PR adds the screens on it:
  `site/js/lib/api.js` (fetch wrapper, never throws, status 0 means offline), `lib/store.js` (drafts in
  localStorage under `tc.drafts`, schema version `tc.schema` = 1 with a migrations list, upload queue with
  retry and back-off, an upload never removes words typed after it began), `lib/dates.js`, `screens/entry.js`
  (write, date as year with optional month and day, edit, delete, version list, restore) and
  `screens/timeline.js` (the Today timeline under "My story", pending stories marked, Undo bar).
  Routes `#entry`, `#entry?id=ID`, `#timeline`, `#timeline?undo=ID`; Home links to both. Styles: `css/entries.css`.
- Delete is a soft delete. After it the timeline shows an Undo button that stays until used (no timer, survives
  a reload). Restore adds a new version; nothing is overwritten.
- Measured with headless Chrome over CDP against a local full-stack server (two Chrome profiles, a phone at
  375 px and a desktop at 1280 px, one invented test user under `test.invalid`): 32 of 32 flows passed; sideways
  scroll 0 px on every screen checked; smallest tap target 64 px; lowest contrast 7.03:1 for normal text
  (night, story date), 4.79:1 only for the large bold orange button label (limit 4.5:1). Day, night and Hebrew
  (right to left) checked. `check.py` 10 of 10. axe-core was not run (not vendored).
- Left for the voice slice (8): the microphone and read-aloud controls. `ui.js` has only the visual buttons,
  with no behaviour, so the entry screen has none rather than a dead button. Slice 8 adds both here.
- Owner step (not applied on 2026-12-05): production D1 migration `0003_entries.sql`. Until it runs, the live
  entries endpoints cannot work, because their tables do not exist in production. Run once, from the project folder:
  `wrangler d1 migrations apply be4now --remote`.
- Not built here: the sign-in provider steps are still the owner's (live sign-in answers "unavailable"), so a
  signed-out visitor sees the screens but cannot save online; words stay on the device meanwhile.
- Next in build order: slice 8 (Voice both ways, issue #15).

## Update (audit, 2026-12-05)
- `main` holds slices 1 to 7 (server part of 7 in PR 82) and the shell part of slice 18. Live: https://www.be4now.com.
- Full audit: `docs/audit-2026-12-05.md` (scores, measured findings, the owner list). Fixes merged: PR 79
  (security headers on `/api/` answers, open CORS header removed) and PR 80 (expired sign-in rows cleaned).
- Open for the owner: the Cloudflare zone settings, the sign-in provider steps and the legal topics, all
  listed in the audit under "Needs the owner".
- The sections below are from 2026-11-30 and are kept as history.

## Update (slice 3, style gate)
- PR #60 (`feat/style-gate`): gallery under `tools/style-gate/`, results in `docs/DESIGN.md`. check.py 7 of 7; sheets viewed at 375 and 1280, day and night; all 11 scripts fit at 375.
- Open: owner picks intensity A, B or C and a display direction (O4). Shipping needs a self-hosted open font; the five measured faces are system stand-ins.
- Next in build order: slice 4, then 5 to 10, then 20 to 22.

## Update (be4now plan session)
- `feat/apply-be4now-name`: the app name is now be4now in `site/index.html`, `site/js/app.js`, `site/data/i18n/en.json` and `he.json`. check.py 7 of 7; English home verified at a true 375px width (night). Hebrew not re-screenshotted; only the name string changed.
- Docs keep the working title "Time Capsule" until the trademark result.
- Owner actions: confirm be4now.com holder; connect Cloudflare Pages (#42); send legal topics (#5) to Omer Hanegbi or Omri Siri.

## Shipped
- Name decision on `feat/name-and-domain` (pushed; a pull request closing #9 is open against `main`; not merged):
  - The owner chose **be4now** as the name (2026-11-30).
  - `docs/research/naming.md`: the decision, the domain status, the name check, a method correction and next steps (e152bfd).
  - `docs/plan/legal.md`: a trademark clearance topic for be4now, routed to the legal contacts. No advice given (e152bfd).
  - `docs/research/competitors/landscape-2026-11.md`: the 2026-11-30 landscape refresh for the lead feature and the name (082d994).
  - `docs/PLAN.md` and `docs/plan/slices/02-name-and-domain.md`: slice 2 status updated.

## Verified
- Landscape, 2026-11-30: nine new candidates read; the three-part test applied (one relative's stories shape another's
  interview; the teller approves each story; a Hebrew or Arabic interface). No product or substitute read that day does
  the cross-relative mechanic on public pages. Confidence medium: gated features and launch dates after 2026-10-12 are unconfirmed.
- Domains, RDAP at 09:26 UTC on 2026-11-30:
  - `be4now.com`: HTTP 200 (registered; the holder is not shown).
  - `be4now.net`: HTTP 404 (Verisign).
  - `be4now.app`, `be4now.co`, `be4now.io`: HTTP 404 (rdap.org bootstrap).
  - Verisign returned HTTP 400 for the non-`.com`/`.net` names. That was a method error, not a result, and the names were rechecked.
- `python3 scripts/check.py`: 7 of 7 guards pass (parse, size, secrets, rtl, i18n, manifest, docs) before commit e152bfd.
- Remote: after the push, `HEAD` and `origin/feat/name-and-domain` both point at e152bfd.

## Not done / known issues
- `be4now.com`: RDAP shows it as registered but not its holder. The owner states that it is theirs; the registrar has not
  verified this. The slice 2 criterion "available by RDAP" is therefore not met for `.com`. See open decision 1.
- Trademark clearance for be4now is not done. USPTO, EUIPO and WIPO were not directly reachable. Near-matches to check:
  BeNow and Be Now (meditation), BeHereNow (social), BE NOW (dental, different class), BE4Group (commerce) and Be4 (field unknown).
- Slice 2 remains open: the app name is not yet applied in `site/data/i18n/*.json` or `site/index.html`, and the site does not
  yet load on the domain (this needs Cloudflare Pages, #42).
- The working title "Time Capsule" still appears in `CLAUDE.md`, `docs/` and `site/`. It was not changed in this session.
- Carried over: Memoirji (search summary only), SafeBeyond, Afterlife AI and the other prices in `docs/plan/costs.md` were
  not re-checked. Not read: Lineage, 100 Tales, Kindred Tales, Fireside, Memoir, LifeScribe AI, Kinsome, Autograph, Reddit.

## Decisions (answered 2026-11-30)
1. The name stays be4now. Open: the owner confirms the holder and renewal date of `be4now.com` at the registrar. If the owner
   does not hold it, the free `.com` alternatives on 2026-11-30 were kanelu.com, lifeofu.com and jarofyou.com.
2. The older "Time Capsule" trademark line was removed from `docs/plan/legal.md`; the be4now topic replaces it.
3. A pull request for `feat/name-and-domain` is open against `main` and closes #9. Issue #4 (the name) can close when the
   owner confirms the domain.
4. Unchanged: data location (#3); the legal topics (#5, now 27 topics); the help list (decision 9).

## Next session prompt
> Open a new session in /Users/zim/Claude Code/time-capsule on Sonnet. Read CLAUDE.md, docs/HANDOFF.md, the slice 8
> row in docs/PLAN.md and docs/plan/slices/08-voice-both-ways.md. If the owner has decided the speech engine, run
> /slice for issue #15 (Voice both ways); otherwise run /slice for slice 9 (Photos, issue #16). Start no other sessions.
