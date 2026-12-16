# Handoff: 2026-12-16 (be4now, week of 2026-12-14)

## Shipped (all squash-merged on `main` after green CI; main at c44e201 when written)
- B4-AXE #115, B4-STORY1/NEXT/M1 #116, B4-PURGE #117 (code only), B4-AUTH0-DELETE #118, B4-ROLLBACK and B4-HSTS #119,
  B4-C1 and B4-NAME #120, handoff #121.
- Slice 9 photos: 9a server #122 (migration 0006, `/api/media`, JPEG check refuses all metadata), 9b browser #123.
- Slice 8 voice, browser half #124 (`lib/voice.js`, `lib/speak.js`, `voice_flow.py`).
- Slice 10 interview #126 (migration 0007, safety in plain code, model client off without key; `Refs #17`).
- Slice 11 part 1 #127 (writer, changes on request with Keep or Undo, versions, read-aloud; migration 0008; `Refs #18`).
- Slice 11 part 2 (this PR, `Closes #18`): points to confirm one at a time (`_lib/suggestions.js`, `api/suggestions/`, `screens/story-points.js`; no question cites a story the person cannot read) and interview notes the person reads, hears, deletes and undoes, which the next interview follows up on (`_lib/interview_summary.js`, `api/summaries/`, `screens/interview-notes.js`). No new migration. Model off. Details: `docs/plan/slices/11-story-writer.md` (last section).
- B4-DESIGN-AUDIT-1 #125 (docs only: 1 P1, 1 P2, 4 P3 findings). Backlog #128 (`docs/plan/ideas.md`, 2026-12-16 block).

## Verified
- Local before the part 2 push: `check.py` 12 of 12, `test_api.py` 225 of 225 (incl. `test_suggestions.mjs`), `run.py` 694, axe 155, `points_flow.py` 50, `story_ai_flow.py` 48, `interview_flow.py` 73, `photo_flow.py` 16 (it scrolls to the lazy picture first), story, voice, update and purge suites, all at 375 px.
- Live 2026-12-16: be4now.com serves manifest version b33e7a62c2e0 = main at 73a8fbb. `live_check.py`: 23 of 24 PASS,
  headers 9 of 9 (HSTS `max-age=15552000; includeSubDomains`). The one FAIL is item 1 below. Live schema reads 0002.
- Production Lighthouse phone median 100 (release e7702d864332, `docs/MEASURE-C1-2026-12-15.md`). Score average 5.94.

## Not done / known issues
- **1. FAIL in live_check:** the signed-out Home page calls `/api/interviews` and gets a 401 (a console error). Ask only
  when signed in. A HEAD request to `/api/health` answers 404 (GET is 200): check health with GET, never `curl -I`.
- Slice 11 live parts (owner desk I11-1 to I11-8): migration 0008 (apply with 0007, before the key; the interview and the export work without it) and the key need the owner; the prompts never ran on a real model; the changed interview consent waits for counsel (I11-6); Hebrew read (I11-3, I11-7). Points compare only with stories of the same profile; a note can be deleted, not edited.
- Not live: migrations 0003 to 0008, the purge Worker, provider removal (needs the Management keys), the AI key.
- Photos: no Undo for Remove, none on the timeline. Voice: no saved clip or own speech-to-text. B4-M1 cleanup left.
- UNKNOWN until done: real-phone proof of updates, speed, photos and voice; a rollback drill.
- Backlog rows are in `docs/plan/ideas.md`. 44 local branches and 6 worktrees (besides the main checkout) exist; nothing may be deleted without the
  owner's list (control room asked for no deletions).

## Open decisions (need the owner; all on the owner desk file)
1. One live-database yes per migration 0003 to 0008 and the purge Worker deploy | recommended: yes after counsel reads the 30-day text.
2. AI: key, `AI_ENABLED`, model (Haiku 5.5 recommended), limits; counsel on B4-AI-CONSENT (Omer Hanegbi, Omri Siri).
3. Choose the new name from five (`docs/research/naming-shortlist-2026-12-15.md`) | recommended: TellBeacon.
4. Auth0 Management keys, EU tenant, privacy and terms texts, second-copy account, help list by country, native readers.

## Next session prompt
> Model: Sonnet. Effort: medium.
> Open in: /Users/zim/Claude Code/time-capsule (never the parent).
> Read CLAUDE.md and docs/HANDOFF.md, then do these rows in order, one PR each, local guards first, one push each:
> a1 fix the signed-out 401 on `/api/interviews` (live_check must reach 24 of 24 after deploy), then add the health HEAD handler or the GET note in `docs/ROLLBACK.md`;
> a2 (slice 11 part 2) is done: do not start it again;
> a9 fix the P1 and P2 findings of the design audit (`docs/` report from PR 125);
> a13 slice 24 launch readiness: export and delete completeness tests, limits, axe on all screens.
> Done when: each row's check passes locally and at 375 px, and `live_check.py www.be4now.com` is re-run after the deploy.
> Out of scope: live database or R2 writes, deleting any branch or worktree, any rename.
