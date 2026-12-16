# Handoff: 2026-12-16 (be4now, week of 2026-12-14; slices 10 and 11 added)

## Shipped (all squash-merged on `main` after green CI; main at the slice 9b merge)
- B4-AXE | #115 | axe-core 4.14.1 pinned in `tools/axe-core/`, never shipped; CI step on 9 screens.
- B4-STORY1, B4-NEXT, B4-M1 | #116 | writing area first, "Tell another story", question of the day, `scripts/measure.py`.
- B4-PURGE | #117 | 30-day erase job, scheduled Worker, `purge_log` (migration 0005). Code only.
- B4-AUTH0-DELETE | #118 | account delete removes the provider record first (mocked test). B4-WRITER code part: sign-in rotation already shipped in B4-P15.
- B4-ROLLBACK, B4-HSTS | #119 | `docs/ROLLBACK.md`; HSTS `max-age=15552000; includeSubDomains` in code.
- B4-C1, B4-NAME | #120 | production Lighthouse phone median 100 x4 (`docs/MEASURE-C1-2026-12-15.md`); five-name shortlist.
- Slice 9a | #122 | photos, server: migration 0006, `/api/media`, JPEG check refuses all metadata, erased with story, account and purge job.
- Slice 9b | see `git log` | photos, browser: `lib/photos.js`, `screens/entry-photos.js`, `photo_flow.py` (16 checks at 375 px).
- Slice 8 | see `git log` | voice, browser half: `lib/voice.js` (dictation, restarts through silence, Done stops), `lib/speak.js` (read aloud, sentence pieces, device voice), `lib/voice-ui.js`; Speak and Read aloud on the story screen, each version and the question; `test_voice.mjs` (21), `voice_flow.py` (20 at 375 px, Hebrew rtl).
- Slice 10 | see `git log` (`Refs #17`) | interview, everything that works without the live key: migration 0007, rules and safety (`interview_rules.js`), quota that fails closed, injectable model client (off without key and `AI_ENABLED=1`), endpoints under `functions/api/interviews/`, screen `interview.js`, `listen.js`; `test_interview.mjs`, `interview_flow.py` (73 at 375 px). Details: `docs/plan/slices/10-interview.md` (last section).

- Slice 11 | #127 (part 1, `Refs #18`), this PR (part 2, `Closes #18`) | story writer and changes on request (part 1); points to confirm one at a time (`_lib/suggestions.js`, `api/suggestions/`, `screens/story-points.js`) and interview notes the person reads, deletes and undoes, which the next interview follows up on (`_lib/interview_summary.js`, `api/summaries/`, `screens/interview-notes.js`). No new migration (0008). Model off. Details: `docs/plan/slices/11-story-writer.md` (last section).

## Verified
- Local before every push: `scripts/check.py` 12 of 12, `test_api.py` 225 of 225 (incl. `test_suggestions.mjs`), `points_flow.py` 50 of 50 at 375 px, `axe_test.py` 155 of 155, `story_flow.py` 23, `run.py` 694, `update_test.py` 28, `interview_flow.py` 73, `story_ai_flow.py` 48, `voice_flow.py` 20, `photo_flow.py` 16 (the picture is scrolled to first: it loads lazily), `test_purge.mjs`.
- Production (release e7702d864332): Lighthouse median 100, LCP 927 ms, CLS 0.0008 max, load 13 to 39 on 4 cores.
- Average of the 16 criteria: 5.94 (own sum), matches the plan's 5.9. `docs/SCORE-2026-12-14.md`.

## Not done / known issues
- Slice 11 live parts (owner desk I11-1 to I11-8): migration 0008 (apply with 0007, before the key; interview and export work without it) and the key need the owner; the prompts were never run on a real model (rehearsals I11-2, I11-5, I11-8); the changed interview consent text waits for counsel (I11-6); Hebrew read (I11-3, I11-7). Points compare only with stories of the same profile; a note can be deleted, not edited.
- Slice 10 live parts (owner desk I10-1 to I10-8): migration 0007 and the key (`ANTHROPIC_API_KEY`, `AI_ENABLED=1`) need the owner; decision 9 (help list) open; real six-turn spoken interview in two languages, real-phone echo check and VoiceOver not done; recordings of answers and the R2 listing after "leave that out" wait for the recording slice; starting from an uploaded photo not built (the person describes it).
- Not live: purge Worker and migrations 0003 to 0006, provider removal (needs the Management app keys), HSTS (live_check after deploy).
- B4-WRITER removal request waits for counsel. B4-BACKUP-BUILD waits for the second-copy account.
- Cleanup left from B4-M1: 4 needless exports and `isDurable`. Photos: no Undo for Remove, none on the timeline.
- No real-phone proof of updates or speed. The rollback page has not been drilled.

- Slice 8 not built: saved voice clip with later upload and our own speech-to-text (`functions/api/transcribe.js`, migration): needs live R2, an AI key and a live database yes. Real-phone listening test and counsel on the speech-service sentence are on the owner desk (2026-12-16).

## Open decisions (need the owner; all on the owner desk file)
1. Live database yes for migrations 0003, 0004, 0005, and the purge Worker deploy, one yes each | recommended: yes after counsel reads the 30-day text.
2. Choose the new name from five (docs/research/naming-shortlist-2026-12-15.md) | recommended: TellBeacon.
3. Auth0 Management app keys (docs/OWNER-STEPS.md, last section) | recommended: do it with B4-REGION.
4. EU sign-in tenant, privacy and terms texts, second-copy account, real-phone check, counsel questions (Omer Hanegbi, Omri Siri).

## Next session prompt
> Model: Sonnet. Effort: medium.
> Open in: /Users/zim/Claude Code/time-capsule (never the parent).
> Read CLAUDE.md and docs/HANDOFF.md. Run /slice for the next slice in docs/plan/plan-to-9-2026-12-14.md (slice 11 is built).
> Done when: the slice file's "Done when" holds, tested locally and at 375 px.
> Out of scope: live database, R2 or AI-key use without the owner's yes in the session.
