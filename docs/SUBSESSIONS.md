# Sub-sessions: one per remaining slice

Written 2026-12-04 by the master session. Build order is `docs/PLAN.md` (family slices 20 to 22 come right
after 10). One sub-session builds one slice on `feat/<slice>` and opens a PR; the master reviews it and merges
on green, then updates Status. `Wait` means an owner step or a decision. Rows that touch the same files are
stacked (one after the other), never parallel; every slice also adds keys to `site/data/i18n/*.json`, so
merge those one at a time. Model: O = Opus, S = Sonnet; effort in brackets.

| Slice | Model | Branch | Main files | Done when (short) | Depends on | Parallel with | Status |
|---|---|---|---|---|---|---|---|
| 5b R2 | S [low] | feat/r2-bucket | wrangler.toml | health ok for db and bucket on preview | Wait: owner enables R2 | any | blocked |
| 6 Sign-in | O [high] | feat/sign-in | functions/api/auth, _lib/access.js, session.js | email-code sign-in; A gets 404 on B | 5b; Wait: provider choice, account, secret | none (security core) | open |
| 7 Entries | S [med] | feat/entries | migrations/0003, functions/api/entries, screens/entry.js, timeline.js, lib/store.js | write, edit, undo, versions | 6 | none | open |
| 8 Voice | S [high] | feat/voice | lib/voice.js, speak.js, api/transcribe.js, api/media, migrations/0004 | dictate in 2 languages; clip survives drop | 7, 5b; Wait: engine listening test | 9 only after 8 merges (api/media) | open |
| 9 Photos | S [med] | feat/photos | lib/photos.js, screens/entry.js, api/media | 3 photos, no EXIF, 401 and 404 | 7, 8 | none | open |
| 10 Interview | O [high] | feat/interview | api/interview.js, _prompts/interviewer.js, _lib/quota.js, migrations/0005, screens/interview.js, lib/listen.js | 6-turn hands-free interview | 6, 7, 8; Wait: Anthropic key secret, help list (decision 9) | none | open |
| 20 Circles | O [high] | feat/circles | migrations/0010, api/circles, _lib/access.js, screens/circle.js | keeper invites; members add people | 6, 7 | none (access.js) | open |
| 21 Stories about each other | O [high] | feat/stories-together | migrations/0011, api/approvals.js, api/questions.js, _lib/access.js, screens/approvals.js | approval before others see; sit together | 20, 10; Wait: consent wording cleared by Omer Hanegbi or Omri Siri | none | open |
| 22 Weekly question | O [high] | feat/weekly-question | migrations/0012, _lib/email.js, api/answer, _lib/answer-link.js, scheduled sender | opt-in email; answer link | 21; Wait: email provider and account, domain, secret | none | open |
| 11 Story writer | O [high] | feat/story-writer | api/write.js, edit.js, suggestions.js, _prompts, migrations/0006, screens/story.js | interview becomes story; edits by yes only | 10 | 12 (disjoint files) | open |
| 12 Collections, trips | S [med] | feat/collections-trips | screens/collections.js, trip.js, lib/geo.js, vendor map | Now button; map with 5 points | 7, 9; Wait: basemap choice | 11, 14 | open |
| 13 Family, kid mode | S [high] | feat/kid-mode | migrations/0007, screens/family.js, kid.js, api/profiles | parent adds child; child isolated | 6, 7, 9 | 12 | open |
| 14 Keepsake engine | S [high] | feat/keepsakes | data/formats, screens/keepsake.js, reader.js, lib/pages.js, css/print.css, migrations/0008 | photobook and autobiography, PDF | 7, 11; Wait: PDF method | 12 | open |
| 15 More formats | S [med] | feat/more-formats | data/formats/* | 7 formats render; second language | 14 | 16 | open |
| 16 Translations | S [med] | feat/translations | data/i18n/*, docs/TRANSLATION.md | 11 languages at 375; RTL mirrors | all UI slices; Wait: native reviewers | 15 | open |
| 17 Example, tutorial | S [med] | feat/tutorial | data/example, screens/tutorial.js, help.js | first question in 2 taps | 10, 14 | 16 | open |
| 18 Offline (queue) | S [high] | feat/offline-queue | lib/store.js, sw.js | offline entry, photo, clip sync | 7, 8, 9; shell merged (PR 69) | 19 | open |
| 19 Sharing | S [med] | feat/sharing | migrations/0009, api/shares, functions/s/[token].js, screens/share.js | link opens; revoke gives 404 | 14 | 18 | open |
| 23 Feels like home | S [med] | feat/feels-like-home | lib/theme.js, api/theme.js, _prompts/theme.js | contrast-valid variants | 11 | 24 | open |
| 24 Launch readiness | O [high] | feat/launch-readiness | api/export.js, account.js, _lib/quota.js, docs/LAUNCH.md | zip export; deletion; full axe audit | 5 to 22 | none | open |
| 25 Public launch | O [med] | feat/public-launch | docs, headers, statements | sign-offs recorded; statements live | 24; Wait: legal sign-off (Omer Hanegbi or Omri Siri), reviewers | none | open |

## Briefs
Each brief starts: read `CLAUDE.md`, `docs/HANDOFF.md`, the slice file named below and its "Read also" line only.
Build on the branch, verify at 375 and 1280 px, day and night, open a PR that says `Closes` its issue, run `/handoff`.

- **5b R2:** create bucket `be4now-media`, add `MEDIA`, check `/api/health` on the preview. Start no other sessions; report back to the master.
- **6:** `docs/plan/slices/06-sign-in-and-profiles.md`. Compare providers with sources first and put the choice to the owner. Start no other sessions; report back to the master.
- **7:** `07-entries.md`. Local-first saves, every save a version, undo. Start no other sessions; report back to the master.
- **8:** `08-voice-both-ways.md`. Run the engine listening test with the owner before wiring. Start no other sessions; report back to the master.
- **9:** `09-photos.md`. EXIF stripped in the browser, location by consent only. Start no other sessions; report back to the master.
- **10:** `10-interview.md`. Never presses, never raises painful topics; harm help list. Start no other sessions; report back to the master.
- **20:** `20-circles-and-people.md`. Child criteria wait for 13. Start no other sessions; report back to the master.
- **21:** `21-stories-about-each-other.md`. Consent before visibility; legal wording first. Start no other sessions; report back to the master.
- **22:** `22-weekly-question.md`. Opt-in only, no tracking pixel; confirm scheduled Functions. Start no other sessions; report back to the master.
- **11:** `11-story-writer.md`. The AI never invents facts. Start no other sessions; report back to the master.
- **12:** `12-collections-and-trips.md`. Location opt-in. Start no other sessions; report back to the master.
- **13:** `13-family-and-kid-mode.md`. Picture-first, no sharing by default. Start no other sessions; report back to the master.
- **14:** `14-keepsake-engine.md`. Formats are data. Start no other sessions; report back to the master.
- **15:** `15-more-formats.md`. No new screens. Start no other sessions; report back to the master.
- **16:** `16-translations.md`. Machine drafts, named human reviewers. Start no other sessions; report back to the master.
- **17:** `17-example-and-tutorial.md`. Fictional data only. Start no other sessions; report back to the master.
- **18:** `18-offline-and-install.md`. The shell exists; build the queue and media cache. Start no other sessions; report back to the master.
- **19:** `19-sharing.md`. Revocable, location off by default. Start no other sessions; report back to the master.
- **23:** `23-feels-like-home.md`. Never moves layout. Start no other sessions; report back to the master.
- **24:** `24-launch-readiness.md`. Measured quotas and full audit. Start no other sessions; report back to the master.
- **25:** `25-public-launch.md`. No advice on legal topics; route to the contacts. Start no other sessions; report back to the master.

Research sessions that need no owner step (docs only, parallel): auth providers (slice 6), email providers
(slice 22), speech engines (slice 8). Each writes one file under `docs/research/`.
