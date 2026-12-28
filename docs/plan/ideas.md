# Ideas

The owner asked for "more features" beyond the plan (interview round 5). Each idea becomes a GitHub issue
labelled `idea`, and it moves into a slice only when the owner chooses it. Ideas already accepted for later are
in `docs/plan/after-launch.md`. To list the open ideas: `gh issue list --label idea`.

Open ideas on 2026-10-10:
- [#33](https://github.com/SamuelLClemens/time-capsule/issues/33) The visual family tree and the family story keepsake
- [#34](https://github.com/SamuelLClemens/time-capsule/issues/34) A drawing trial
- [#35](https://github.com/SamuelLClemens/time-capsule/issues/35) Capture for people who never open an app
- [#36](https://github.com/SamuelLClemens/time-capsule/issues/36) Printed books
- [#37](https://github.com/SamuelLClemens/time-capsule/issues/37) Paid plans
- [#38](https://github.com/SamuelLClemens/time-capsule/issues/38) Audiobook keepsake, phone app for trips, more languages, AI photo descriptions

Recorded 2026-12-09 (audit harvest, owner words of 2026-12-08):
- Role addresses on the site's domain (`info@`, `security@`, others the owner names) all forwarding to the owner; a real
  `security.txt` ships only after forwarding is proven (slice B4-SECTXT).
- Weekly-question email through Cloudflare needs the Workers Paid plan (3,000 emails a month included); the owner checks the plan before slice 22.
- Off the record for interview answers waits for the interview tables (slice 9 and later); it will reuse "Delete for good".
- The name be4now will change (L6): slice B4-NAME; the share-card and address work waits for it.


Recorded 2026-12-16 (week of 2026-12-14; each leaves this list only when it ships, with its PR):
- Shipped in PR 131: the signed-out `/api/interviews` check and HEAD on `/api/health`.
- Photos: Undo for "Remove this photo" (the accessibility floor prefers undo; today the server erases at once), photos shown on the timeline, and the i18n guard compares en and he only.
- Offline capture queue (slice 18): a photo or voice clip that fails to upload retries from the device (today it says so and asks to choose it again).
- Voice (slice 8): the saved voice clip with later upload and our own speech-to-text; both need the live R2, AI key and a live database yes; decide together with slice 10.
- Interview (slice 10): start an interview from an uploaded photo; recording with speech-to-text; the help list by country (decision 9); native review of the safety word lists.
- Cleanup left from B4-M1: 4 needless exports and `isDurable`. B4-BACKUP-BUILD code waits for the second-copy account.
- B4-DESIGN-AUDIT-1 (PR 125) findings: 1 P1, 1 P2 and 4 P3 are listed in its report; each becomes a fix row.
- Real-phone proof of updates, speed, photos and voice, and a rollback drill, are UNKNOWN until done (owner desk).
- Desktop layout (audit F4, kept 2026-12-16): the 1440 px page is one 910 px framed column with the header tools mid-row; make Language and Sign in right-aligned and use the width for a two-column story and timeline. Larger design task, after slices 12 to 19.

## Suggestions saved 2026-12-22 (not decisions)

From a tool and idea review. None is planned. What other apps do, and what each tool sends over the network, is
ESTIMATED. Nothing was installed. Check licence and fit again before using a tool.

- Family recipe card with its story.
- Letter that stays closed until a date (say on screen that this is not encryption).
- "On this day".
- "About 1970" rough dates, so an old memory needs no exact day.
- Story starter picture cards: school, first job, wedding.
- Memory slideshow: photos and captions, read aloud.
- Tools: Paged.js (MIT, book pages for the PDF decision), perfect-freehand (MIT, child drawing), TimelineJS3 (MPL-2.0, local files only).
- A plain "What leaves your device" table.
- A "Report a wrong fact" button (to a dedicated address, never a personal one).
- A "New since your last visit" line, stored only on the device.
- Owner request, 2026-12-20: once this project runs on its real website, translate it fully into every language relevant to it, then run one review agent per language. Each agent reads every page in its language at 375 and 1280 px, checks that the flag icon in the top menu reaches every language and that switching keeps the same page, and reports wrong or unnatural text. Fix what it finds; only then make each language live. Same pattern as Better Volunteer BV-LANG2 and BV-LANG3.
- Decision 2026-12-22 (owner): on-device speech to text is dropped for now; keep the browser speech service and its privacy line. Trial: best Hebrew word error 39.5% (ESTIMATED from 10 clips, no real phone).
- Decision 2026-12-23 (owner): on the story page, when a person changes only the year, month and day become "Not sure". Today a new story starts with today's full date, so typing only 1974 saves an exact day in 1974 that the person never gave (`site/js/screens/entry.js`). Rules: only while month and day are untouched; never clear a month or day the person chose; never change the date of a saved story or a kept draft on opening. Done when: year 1974 alone saves "1974", a chosen month or day stays, and it is shown at 375 px. Built (B4-YEAR-ONLY, PR 165, live 2026-12-27).
- Decision 2026-12-27 (owner, form in the CEO chat, relayed): choice 1 "Family questions (Recommended)": build the story thread with questions from relatives first. Choice 2 "Questions, paper (Recommended)": question deck and one printed page before the family circle. Plan choices 3 to 8 are open. This is not yet a yes to build the merged plan (workspace `reports/be4now-plan-2026-12-27/`).
- Decision 2026-12-27 (owner, form in the CEO chat, relayed): choice 3, relatives try it "When all is built". Choice 7, paper test in the family trial: "Yes, include (Recommended)". Choice 8, second copy of stories: "Before first story (Recommended)" (the account needs its own yes). Choices 4, 5 and 6 were answered the same day (see the owner answers in `decisions.md`). These record choices for the plan; they are not a yes to build the merged plan.
- Owner answers 2026-12-27 (relayed; full text in `decisions.md`), queued after the current slice: (a) keep voice recordings (today no clip is stored); (b) put the operator name on Privacy, Terms and About, with a contact placeholder until an address is chosen; (c) add an under-16 age check step; (d) rewrite page sentences that are not yet true, build the missing features, then restore each promise; (e) show one Hebrew serif option beside Rubik in the next design pictures. AI model stays at $0 until the family has used the Thread.
  - Limits (CEO correction, 2026-12-27): "build" means branch, tests and PR only. Each live database file, Worker deploy, provider or hosting setting, new account or cost needs its own owner yes, asked through the CEO chat. Voice recordings: decision recorded only; do not build or enable storage yet (whether each story needs its own yes is open).
