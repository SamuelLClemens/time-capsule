# Sign-in and saving: ordered plan (2026-12-25)

Owner decisions of 2026-12-25: `decisions.md`. Goal: 3 to 5 family members can sign in and their stories are
kept online, at $0. Today, live: sign-in answers "unavailable", and words stay in that one browser.
Read from the repository on 2026-12-25; no live database was queried.

## Order

| Step | What | Who | Done when |
|---|---|---|---|
| 1 | **B4-DRAFT-OWNER** (first build slice, no live access) | Claude | see below |
| 2 | **B4-MIGRATE-ONE**: apply one migration file at a time, proven on a local D1 | Claude | a written procedure applies 0003 alone to a local database that holds 0001 and 0002, records its name, and a second run adds nothing |
| 3 | Live migrations 0003 to 0008, in order, one yes each | owner yes, Claude prepares | each file applied and confirmed by the command's own output |
| 4 | Sign-in provider and variables, **Production only** (`../OWNER-STEPS.md` Part 4) | owner | `/api/auth/status` answers `available: true` |
| 5 | **B4-LIVE-SIGNIN**: check on the real tenant | Claude and owner | round trip on a phone and a desktop; an address not on the list is refused; a story saved on one device shows on the other; sign out leaves nothing on the device |
| 6 | The rest of the whole plan | Claude | `../PLAN.md` build order (20, 21, 22, then 11 to 19, 23 to 25), after a10 photo Undo and timeline and the year-only date fix |

Step 3 comes before step 4: without `0004_rate_limits.sql` the sign-in routes fail closed (503), although
`/api/auth/status` would still say available. All six files only add; `0003` holds the stories. `0006` to
`0008` are needed even without photos or AI, because account export and delete name their tables.
Family members get separate accounts and do not see each other's stories until circles (slice 20).

## Step 1: B4-DRAFT-OWNER
Why: a draft in `site/js/lib/store.js` records no owner. `syncDrafts()` uploads every waiting draft to
whoever is signed in. Words written signed out, or left after a session ended (7 idle days, 30 at most),
can reach the next account on a shared device.

Done when, each with a test (two accounts, one device) and shown at 375 px:
- A draft written while signed in carries that account and never uploads to another one.
- Words written signed out upload only after the person says yes; "Not now" keeps them on the device.
- Another account's drafts are not shown to the signed-in person and are never deleted.
- An ended session keeps the words, and they upload when the same account signs in again.
- The slice also checks `open` drafts (Save never pressed) and the photo queue for the same fault.

Files: `store.js`, `photo-queue.js`, the screens that list drafts, `site/data/i18n/`. No migration.

## Step 2: why it is needed
The live rule wants one yes for each migration, and `migrations apply` runs every waiting file. The likely
way: point `migrations_dir` at a scratch folder that holds the files up to the one approved (not proven yet).

## Cost
- Auth0 free plan and Google sign-in: $0 (`../research/auth-providers.md`; limits ESTIMATED, check at sign-up).
- Auth0 says its Google test keys are not for production, so step 4 needs the owner's own Google OAuth
  client ([Auth0 docs](https://auth0.com/docs/authenticate/identity-providers/social-identity-providers/devkeys), one source).
- Email codes need a separate sender. Resend Free is the recorded $0 option (`../research/email-providers.md`).
- D1, R2 and Pages: free tiers (`costs.md`). The planned AI model key is paid: open question 3.

## Open questions (sent to the owner through the CEO, 2026-12-25)
1. Sign-in: Google only, or also email codes? Recommended: Google only, if every tester has a Google
   account. Both can give one person two accounts.
2. Live migrations: keep one yes for each file? Recommended: keep it, with step 2.
3. AI parts (interview, story writer) at $0: recommended: leave them off until step 6, then compare free
   tiers before any paid key.
