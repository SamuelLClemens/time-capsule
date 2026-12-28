# Open findings (plan A0, checked 2026-12-27 against `38c4898`)

Read from code, git and PR text. No screen was rendered, no test but `check.py` was run, no live system was read.
Line format: item | status | proof | home. Faults 1 and 2 were fixed on 2026-12-27 (see Shipped); the
numbers of the others stay as they were.

## Open small fixes, no owner decision, ranked by user harm
3. Home bubble overlaps the roof at 1440 px, English, 200% text (51.4 px in `HANDOFF.md`) | open | `scripts/screens/first_view_test.py:97` skips this case | A2 (reopen)
4. 404 page and old cream screens (those built by `screen()`) sit under a sky-coloured bar | open | `site/404.html:7` sky colour, `site/404.html:12-14` old stylesheets; `site/index.html:7` | later (seaside rest)
5. Three needless exports left from B4-M1 | open | `site/js/lib/ask.js:5`, `site/js/lib/store.js:55` and `:116` | later
6. Signed in, a waiting story, then an unusable date or empty box, then leaving the screen: the words stay on the device until Save is pressed again | open (read from code and a probe) | `site/js/screens/entry.js` `keep` | later
7. A story refused on reconnect (for example 400) still says "will go online" | open (older behaviour) | `site/js/lib/store.js` `syncDrafts` sends `tc:synced` only when something arrived | later

## Other open items
- B4-IDS, create: a free id answers 201, a taken one 404 | open (accepted: ids are random 128-bit) | `scripts/test_ids.mjs:74` | later
- Photo Undo for "Remove this photo" | open | `site/js/screens/entry-photos.js:80` deletes at once; `functions/_lib/media.js:189-190` erases file and row; `migrations/0006_media.sql` has no `deleted_at` | later (needs a schema change, so a live yes)
- Photos on the timeline | open | `site/js/screens/timeline.js:35-44` draws date, words and note only | later
- Audit F4, desktop width: My stories and story pages use one column | open | `site/css/entries.css:16` | later (Group C)
- Photos total over 40 MB are left out of the download; `account.exportBody` says "every story" and not this | open | `functions/_lib/account.js:16`, `site/data/i18n/en.json:154` | needs the owner (HANDOFF)
- `signin.why` promises an email code; the owner chose Google only | open | `site/data/i18n/en.json:71`, `sign-in-and-saving.md` answer 1 | needs the owner (HANDOFF says wait)
- `delete.m2` says the provider record stays, also where removal is set up | open | `en.json:173`, `functions/_lib/account.js:200-201` | needs the owner
- `rotateSession` has no caller | open | `functions/_lib/session.js:101` | later (with B4-WRITER)
- Interview started from an uploaded photo | open | `functions/_lib/interview_rules.js:15` has a `photo` trigger; `site/js/screens/interview.js` has no photo | later
- Saved voice clip, later upload, own speech-to-text | open (on-device dropped 2026-12-22) | `CLAUDE.md:21` "no voice clip is stored" | later
- Help list by country (decision 9) | open | `functions/_lib/interview_rules.js:8` | needs the owner
- Native review of safety word lists and new Hebrew | open | `functions/_lib/interview_rules.js:8`, `HANDOFF.md` legal text | needs the owner
- B4-BACKUP-BUILD | open | no `scripts/backup/` folder | needs the owner (account)
- Only `en` and `he` exist; the i18n guard itself checks every language file | open (languages, not the guard) | `scripts/guards/i18n.py:38` | later
- Skip link focus ring cuts across About stripes | unknown (not rendered) | `HANDOFF.md`; styles at `site/css/app.css:23-39` | later
- Bubble tail touches the roof at 320 and 375 px | unknown (not rendered; recorded as intended) | `HANDOFF.md` | none
- Two one-time test crashes (`story_flow`, `first_view_test`) | unknown (cause never found) | `HANDOFF.md` | later
- Real-phone proof of updates, speed, photos, voice; rollback drill | unknown (needs a phone and the live site) | `ideas.md` | needs the owner

## Shipped
- Fault 1, words typed after an offline save are sent on reconnect | shipped, branch `fix/b4-offline-words-keep` | `scripts/screens/story_flow.py` (`offline_then_more`)
- Fault 2, a refused "Keep" is shown beside the button and scrolled into view | shipped, branch `fix/b4-offline-words-keep` | `scripts/screens/story_ai_flow.py` (`lone_refused_keep`)
- B4-IDS, read, change and delete of a foreign id answer like a missing one | shipped, PR 102 (test note PR 106) | `scripts/test_ids.mjs:56-67`
- Sign-in item of `ideas.md` (only one found): signed-out `/api/interviews`, and HEAD on health | shipped, PR 131 | `functions/api/health.js:22`
- Audit F1, year field at 200% text | shipped, PR 132 (not re-measured) | `site/css/entries.css:59-60`
- Audit F2, text size control for visitors | shipped, PR 132, on the new Home PR 155 | `site/js/screens/home.js:161`
- Audit F3, voice button widths | shipped, PR 134 | `site/css/entries.css:141`
- Audit F5, unknown address says so | shipped, PR 134 | `site/js/app.js:61`
- Audit F6, second "My story" heading | shipped, PR 134 | `site/js/screens/timeline.js:55`, `:123`
- Audit F4, header tools part | shipped, PR 137 | `site/css/app.css:173`
- B4-M1, `isDurable` now used | shipped, PR 140 | `site/js/screens/entry.js:158`
- B4-M1, `micButton` now used outside its file | shipped, PR 124 (the B4-M1 note was mistaken) | `site/js/lib/voice-ui.js:9`
- Photo that fails to upload retries from the device | shipped, PR 148 | `site/js/screens/entry-photos.js:56`
- Interview speech-to-text in the browser | shipped, PR 126 | `site/js/screens/interview.js:20`
- A2 list: Skip link | shipped, PR 162 | `site/js/lib/ui.js:201`
- A2 list: repeated wait label | shipped, PR 162 | `site/js/screens/interview.js:340`
- A2 list: cream theme colour | shipped, PR 162 | `site/index.html:7`
- A2 list: stale photo hint | shipped, PR 162 | `site/js/screens/entry.js:177-179`
- A2 list: name split at 320 px and roof overlap (except fault 3) | shipped, PR 162 | `site/css/home.css:7`, `scripts/screens/first_view_test.py:88`

## For the plan
Rows A2 (PR 162) and A3 (PR 158, `aac0b74`) look done but are not marked there.
