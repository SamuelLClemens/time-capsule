# Handoff: 2026-12-15 (be4now, week of 2026-12-14)

## Shipped (all squash-merged on `main` after green CI; main at a08925b)
- B4-AXE | #115 | axe-core 4.14.1 pinned in `tools/axe-core/`, never shipped; CI step on 9 screens.
- B4-STORY1, B4-NEXT, B4-M1 | #116 | writing area first, "Tell another story", question of the day, `scripts/measure.py`.
- B4-PURGE | #117 | 30-day erase job, scheduled Worker, `purge_log` (migration 0005). Code only.
- B4-AUTH0-DELETE | #118 | account delete removes the provider record first (mocked test). B4-WRITER code part: sign-in rotation already shipped in B4-P15.
- B4-ROLLBACK, B4-HSTS | #119 | `docs/ROLLBACK.md`; HSTS `max-age=15552000; includeSubDomains` in code.
- B4-C1, B4-NAME | #120 | production Lighthouse phone median 100 x4 (`docs/MEASURE-C1-2026-12-15.md`); five-name shortlist.

## Verified
- Local before every push: `scripts/check.py` 12 of 12, `test_api.py` 170 of 170, `axe_test.py` 139 of 139,
  `story_flow.py` 23 of 23, `run.py` 622 of 622, `update_test.py` 28 of 28, `test_purge.mjs` 12 of 12.
- Production (release e7702d864332): Lighthouse median 100, LCP 927 ms, CLS 0.0008 max, load 13 to 39 on 4 cores.
- Average of the 16 criteria: 5.94 (own sum), matches the plan's 5.9. `docs/SCORE-2026-12-14.md`.

## Not done / known issues
- Not live: purge Worker and migration 0005, provider removal (needs the Management app keys), HSTS (live_check after deploy).
- B4-WRITER removal request waits for counsel. B4-BACKUP-BUILD waits for the second-copy account.
- Cleanup left from B4-M1: 4 needless exports and `isDurable`.
- No real-phone proof of updates or speed. The rollback page has not been drilled.

## Open decisions (need the owner; all on the owner desk file)
1. Live database yes for migrations 0003, 0004, 0005, and the purge Worker deploy, one yes each | recommended: yes after counsel reads the 30-day text.
2. Choose the new name from five (docs/research/naming-shortlist-2026-12-15.md) | recommended: TellBeacon.
3. Auth0 Management app keys (docs/OWNER-STEPS.md, last section) | recommended: do it with B4-REGION.
4. EU sign-in tenant, privacy and terms texts, second-copy account, real-phone check, counsel questions (Omer Hanegbi, Omri Siri).

## Next session prompt
> Model: Sonnet. Effort: medium.
> Open in: /Users/zim/Claude Code/time-capsule (never the parent).
> Read CLAUDE.md and docs/HANDOFF.md. Run /slice for slice 9: Photos, added privately, with dates and optional places.
> Done when: a photo is resized in the browser with EXIF stripped, uploaded to private R2 behind canAccess, shown on the entry, tested locally and at 375 px.
> Out of scope: live database or R2 writes, location unless the person opts in, any rename.
