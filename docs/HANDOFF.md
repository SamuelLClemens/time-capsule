# Handoff: 2026-12-16 (be4now, evening)

## Shipped (squash-merged on `main`, CI green)
- a1 #131 f0405f8: signed-out `GET /api/interviews` is 200 `{available:false}`; `/api/health` answers HEAD. Live after deploy: `live_check` 24 of 24, headers 9 of 9, console errors 0 (run it with `/usr/bin/python3`: python 3.13 lacks CA certs).
- a9 #132 2b140c2: audit F1 (200% text overflow on Tell a story) and F2 (text size buttons in the Home footer, `lib/textsize-control.js`).
- a13 code part #133 f07c5a8: export now holds `suggestions`; account delete removes them explicitly (11 statements); end-to-end completeness test in `test_api.py`.
- a9b #134 ad1e843: audit P3 F3 (equal voice button widths), F5 ("page is not here" line, `nav.notHere`), F6 (no duplicate collection heading).
- Earlier today: slice 11 part 2 #130; slices 8 to 11, audit #125, backlog #128.

## Verified
- Before every push: `check.py` 12 of 12, `test_api.py` 229, `screens/run.py` 694, axe 155, story flow 23, voice flow 20. 200% text at 375 px: width 375 on Home, Tell a story, My stories, Sign in, English and Hebrew.
- A loaded Mac can make axe flake (one 154 of 155 run passed on rerun). Wait for load to drop.

## Not done / known issues
- **F4 (backlog, keep):** desktop 1440 layout is a 910 px framed column; header tools mid-row; a two-column story and timeline is the fix. Larger design task.
- Not live: migrations 0003 to 0008, the purge Worker, provider removal, the AI key (owner desk). Live schema 0002.
- Control room order still open: a3 slice 12, a10 photo Undo and timeline, a4 slice 17, a5 slice 19 code, a6 slice 23, a8 slice 18 retry, a7 slice 16 draft files, a12 B4-BACKUP-BUILD code, a11 B4-M1 cleanup last.
- a13 owner part: continuity statement, privacy texts (Omer Hanegbi or Omri Siri), VoiceOver walkthrough.

## Open decisions (need the owner)
1. One live-database yes per migration 0003 to 0008 and the purge Worker | recommended: yes after counsel reads the 30-day text.
2. Slice 12 map: no map library or basemap is vendored. | recommended: part 1 draws the trip points as a plain SVG plot (no tiles, no new host); a real basemap needs a licence and 3 sources.
3. AI key and model; new name from five (recommended TellBeacon); Auth0 Management keys.

## Next session prompt
> Model: Sonnet. Effort: medium.
> Open in: /Users/zim/Claude Code/time-capsule (never the parent).
> Read CLAUDE.md and docs/HANDOFF.md, then `/slice` for slice 12 (collections and trips), part 1, no migration needed (`collections.type` already has `trip`; `entries` has `lat`, `lng`, `place`):
> server: `POST /api/collections` (title, type; owned profile only), entries list filter by collection, `createEntry` accepts opt-in lat and lng and a collection id (already accepted); tests in `test_api.py`.
> browser: `screens/collections.js`, `collection.js`, `trip.js`, `lib/geo.js` (watch only after a tap or when permission is already granted); the trip "Now" button adds a note with time and, only if the person turned location on, the place; five points drawn as an SVG plot at 375 and 1280; with location off no coordinates are stored (database query proves it). i18n en and he, add screens to `scripts/screens/run.py` and axe.
> Then a10 (photo Undo, photos on the timeline), a4 slice 17, a5, a6, a8, a7, a12, a11 in the control-room order. One PR each, local guards first, one push, merge on green, report PR number and merge commit to control room 2 (`local_c0b7bb5f-b7e7-492b-a2bb-cb2c9840aeda`).
> Done when: each row's check passes locally and at 375 px (Hebrew too). Out of scope: live database or R2 writes, deleting any branch or worktree, any rename.
