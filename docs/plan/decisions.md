# Open decisions

| # | Decision | Needed by | Recommended |
|---|---|---|---|
| 1 | Data location for the database and media (one region, for example the EU, or automatic) | Slice 5 | Owner decided 2026-12-04: the owner's own Cloudflare account. D1 `be4now` was created with automatic placement (it landed in WEUR). Region decided 2026-12-04 (relayed from the owner): keep automatic for D1 and R2, and state it with a disclaimer on the privacy page (slices 24 and 25). Issue #3 stays open until the owner says to close it. 2026-12-08 (L1, L2): a direction, not final wording: model on Signal's privacy practice, store where it is safest for the user, rebuild or move what is needed. Region options are question 3 in `docs/privacy-design.md` |
| 2 | Final name and domain | Slice 25 (sooner is better) | Run slice 2 early; it blocks nothing (issue #4). 2026-12-08: be4now will change; slice B4-NAME |
| 3 | Poster intensity and display face | Slice 4 | Decided at the slice 3 gallery |
| 4 | Sign-in provider | Slice 6 | Source-linked comparison in slice 6 |
| 5 | Speech-to-text and read-aloud engines | Slice 8 | Listening test in slice 8 |
| 6 | PDF method | Slice 14 | Compared in slice 14 |
| 7 | Email provider for the weekly question | Slice 22 | Source-linked comparison: cost, deliverability, data region, one-click unsubscribe, no tracking pixels |
| 8 | Consent wording for stories about someone, for answers given through a link, and for consent given in person (sit together) | Before slice 21 | Draft in slice 20; cleared with the legal contacts. 2026-12-08 (L4): the owner reads and OKs each consent text |
| 9 | The help list shown when someone may harm themselves | Slice 10 | A source-linked comparison of maintained lists: countries covered, the 11 launch languages, and how often each is updated; the legal contacts confirm |
| 10 | The killer feature: one that solves a real pain and is hard to copy (not languages or price, which a rival copies in days); the claim and the first audience follow from it | Before the round 7 features are planned as slices | Decided 2026-10-12 (round 8): the interviewer that knows your family; the claim, the audiences and the consent settings are in `docs/plan/strategy.md` |

## Owner answers of 2026-12-25 (grill interview)
- For the family first; sell later only if the family keeps using it.
- Build the whole plan; sign-in and saving first (`sign-in-and-saving.md`). Each live database step needs its own yes.
- Free tiers only ($0).
- 3 to 5 family members try it when all is built (chosen against the advice to test first).
- be4now is one of the two projects worked on now.
- Sign-in is Google only. Live migrations: one yes for each file. AI parts off for now ($0).
- Words written signed out stay on the device after sign-out; they upload only after someone says yes.

## Owner answers of 2026-12-08 (B4-PRIVACY)
- L1 and L2: a direction, not final wording. Model be4now on Signal's privacy practice and on what is best and
  safest for the user; rebuild or move whatever is needed. Not modelled on social networks.
- L3 "Writer decides": a story stays private until its writer shares it; the person in it can ask to have it
  removed. This replaces the approval-first rule (`CLAUDE.md`, product, data, editing, slice 21); slice B4-WRITER
  updates them. Answer links (slice 22) keep the storyteller's approval.
- L4: "I read and OK them" (the owner reads and approves each consent text).
- Name (be4now; BeNow and Be Now exist, trademark lists not checked): "we are going to change this and make it
  better so add that to the plan". A naming slice is owed (B4-NAME); no new name is chosen and nothing is renamed.
- Privacy page and terms: "I read and OK them". Drafted in plain words on `docs/privacy-design.md` (B4-TERMS);
  the owner approves or edits them.
- Delete time: "Keep 30 days". A deleted story leaves the live site at once and every other copy within 30 days.
- The answers above are owner decisions, not reviewed by a lawyer.

## Owner answers of 2026-12-27 (given in the CEO chat, relayed to this project)
- AI model stays at $0 until the family has used the family-made Thread.
- Hebrew typeface: keep Rubik; show one Hebrew serif as an option in the next design pictures.
- Privacy, Terms and About choices: open, the owner is answering them in the CEO chat.
- These answers do not approve the merged plan and do not start a new slice.
- Voice recordings, the owner's words: "keep the recordings". Legal contacts were not asked. This conflicts with
  "no voice clip is stored" (`CLAUDE.md`, pages text); neither is changed until the slice that builds it.
- Operator or creator name on the pages: Samuel Clemens.
- Contact address: open. A placeholder stays; no personal email address goes in the repository or on a page.
- Under 16: add an age check step. Nobody has confirmed that removing the rule is free of legal issues.
- Page sentences that are not yet true: rewrite them now, build the missing features, then restore each promise.
- Order: after the current slice. No new slice after 92% weekly usage; the rest waits in the backlog.
- Contact address (2026-12-27, relayed): the owner chose a new contact mailbox and will create it. Keep the placeholder until the address arrives through the CEO chat; no personal address anywhere.
- Public contact address (2026-12-27, relayed): info@be4now.com replaces the placeholder on the pages, in the queued text slice. Forwarding rule exists (read by the CEO chat); delivery not tested. The destination inbox is not written anywhere.
