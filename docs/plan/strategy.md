# Strategy

Decided on 2026-10-12 in interview round 8 (`interview-2.md`); this closes decision 10. The evidence is in
`docs/research/competitors/` (`matrix.md`, `entrants.md`, `reviews.md`, `positioning.md`) and in a prior-art
check made the same day (sources at the end). The costs are in `costs.md`.

## The decision
- **Killer feature:** the interviewer that knows your family. It asks each person questions drawn from what
  their relatives have already told, with each relative's yes.
- **Claim:** "It asks the questions only your family could ask."
- **First audience, in order:** adult children and their siblings who want a parent's story told; then
  multilingual families; then school roots projects.
- **Breadth and focus:** the app carries the owner's whole vision (below); the marketing says one thing.
  The owner: "lets do as much as we can and then focus in one area that solves the greatest pain point and
  have that be the marketing and market strategy".

## How the family interviewer works
1. Each person tells their own stories, one teller at a time: AI interview, speech, writing or photos.
2. When a teller allows it, the interviewer may draw on that story when it interviews a relative: "Dan
   remembers you drove the tractor into the river. What happened that day?"
3. The answer is the new teller's own story, linked to Dan's. A story that involves both people appears in
   both life stories, and each part names who told it.
4. Every question shows where it came from ("from Dan's story, shared with you") and can be skipped.
- **Inputs:** relatives' stories (within each teller's consent setting), family questions, photos, places,
  dates, the people and their relationships, and the summaries of the teller's earlier interviews.
- **Consent settings,** chosen by each teller; the first is the default:
  1. A yes for each story: "the interviewer may ask the family about this" is off until the teller turns it on.
  2. Shared means usable: any story the teller shared with the circle may feed relatives' interviews.
  3. Topics only, never quoted: the interviewer may pick topics from the story but never quotes or names it.
- **Rules that stay:** the AI never invents (it names its source and never states a relative's memory as
  fact); two memories that differ become a question, never a correction; the interviewer never raises a
  painful topic, even one that a relative's story contains; off the record still deletes an answer.
- **Coaching:** when a relative sits with the teller, the app offers tips and the next question, and never
  forces them (the visit coach becomes a tool inside the lead feature).

## The pain it solves
| Pain | Who feels it | Evidence (`reviews.md`) |
|---|---|---|
| The teller stops, or gives one-line answers | The adult child who started it, often after paying; the teller | Storyworth Trustpilot 17 of 99 (12 fell behind or saw it as a chore), Thingtesting 3 of 60, blog comments 5 of 36; Remento 5 of 57 |
| Questions are generic, repetitive, US-centric or painful | The teller | Storyworth Trustpilot 14 of 99, Thingtesting 2 of 60, comments 5 of 36 |
| What people praise: questions that unlock memories | Tellers and families | Storyworth 5 of 20 recent, Remento 5 of 20, Life-Story.ai 4 of 15 |
| What families want: to join in | Relatives | Storyworth 7 of 20 recent, Remento 4 of 20 |
The samples lean to 1 to 3 stars, so the counts show the mix of complaints, not how many customers suffer.
A personal question from a sibling's story is the opposite of a stock prompt.

## Why it is hard to copy
The code is not the barrier: a funded rival could build questions from other stories in months. What it
cannot copy quickly:
1. **Each family's archive.** The interviewer is only as good as what the family has already told here. A
   family with 40 stories gets questions no new app can ask, and a rival starts every family at zero.
2. **The structure underneath.** Rivals sell one narrator per subscription (Storyworth from $69, TellMel
   from $39 a year), and none of the 12 checked needs a person's yes for a story about them (`matrix.md`,
   row 10). Using one person's words in another's interview without consent is a trust risk; our consent
   model is planned from slice 20.
3. **Their prices work against it.** A family whose members feed each other's interviews is one family, not
   five narrator subscriptions.
4. **It grows itself.** To improve a parent's interview, a sibling invites an aunt, and every new teller
   improves every other teller's questions. This loop serves the goal of many families, free.

## Uniqueness (prior art, 2026-10-12)
| Product | What it does | How close |
|---|---|---|
| TellMel | Builds interviews from what the family says at setup; each memoir has one narrator | Partial |
| Life-Story.ai | Relatives send questions; an interviewer mode lets a relative sit with a parent | Partial |
| Memoirji | A human interviewer sends a weekly question from what the parent mentioned | Partial |
| MILA Stories | AI chats with each relative separately and weaves one story; no cross-questions or approval stated | Partial |
| TellKin | Relatives add to a family tree; whether it shapes questions is not stated | Unknown |
| Storyworth Family Calls | A relative joins a call and may ask; a cleaned-up transcript is added | Partial (coach) |
Verdict: none of the pages read says one relative's told stories feed another relative's interview, or that
such use needs the first teller's yes. Vendor pages describe methods in general terms, so this is "unique so
far", to be re-checked before launch.

## Scores
1 to 5; for cost and risk, a higher score means cheaper or safer.

| Candidate | Pain | Unique | Hard to copy | Fit | Cost | Risk | Total |
|---|---|---|---|---|---|---|---|
| **The interviewer that knows your family (chosen)** | 4 | 4 | 4 | 5 | 3 | 3 | 23 |
| The archive outlives us (continuity promise) | 3 | 2 | 2 | 5 | 4 | 4 | 20 |
| The visit coach | 4 | 3 | 2 | 4 | 3 | 3 | 19 |
| Sealed until it matters | 2 | 3 | 1 | 5 | 4 | 4 | 19 |
| Gathering capture, many voices at a meal | 3 | 4 | 3 | 3 | 2 | 1 | 16 |
The others stay in the product as supporting features: the coach inside the lead feature, sealing on request,
and gathering capture later, since the owner asked for a focus on one teller at a time.

## The owner's whole vision (product breadth)
Already in the plan: circles, people and relationships, co-authored stories, stories about someone that wait
for a yes, versions, keepsake formats as data, and (round 7) sealed capsules, each reader's language, the life
map and timeline, and answering by phone. The lead feature is issue #49. New in round 8, each an `idea` issue
until it is planned:
- **Linked life stories (#50):** a story that involves two people belongs to both and adds to each life story;
  life stories have sections and a full autobiography that others can contribute to.
- **Sharing per story and per person (#50):** each person decides which stories reach which people.
- **Vaults (#51):** a story sealed until its teller's death, a child's story sealed from a parent until later, and
  a parent's story sealed for a child.
- **Places take shape (#52):** every story told about a place, layered by time, each reader seeing only what each
  teller shared with them.
- **New keepsakes (#53):** a newspaper article and a person's history, beside the journal, book, graphic novel and
  comic book.
- **Free, or the costs spelled out up front:** `costs.md`.

## Audiences and the market
1. **Adult children and their siblings.** They start the rival products and write the complaints; siblings
   each hold part of a parent's story, which is exactly what the interviewer uses. This is the largest group,
   and the most contested, so we enter it with a feature the rivals lack and at no cost.
2. **Multilingual families.** One relative's story told in English can prompt a question to a grandmother in
   Hebrew; no measured rival has a Hebrew or Arabic interface (`a11y-languages.md`).
3. **School roots projects.** A yearly class assignment in which a child interviews a grandparent. Roots On
   Click (Hebrew, grades 4 to 9, AI writing help, a PDF, no recording) shows the demand. It comes after
   the child-privacy review.
- **One message everywhere:** the claim, shown by a real question built from a sibling's story.
- **Reach:** the owner can reach any group needed (round 8); the channels are planned with the launch slices.

## Risks
- **Privacy:** one person's words reaching another's interview, a child sealing a story from a parent, and
  confirming a death before a vault opens are new legal topics (`legal.md`).
- **Painful material:** a relative's story may hold a loss or a conflict; the interviewer filters painful
  topics before it asks.
- **Cold start:** a family with one teller has nothing to draw on. The interviewer then uses memory triggers
  and family questions, and its first suggestion is to invite a relative.
- **Cost:** reading a family's stories adds tokens to every question (`costs.md`).

## Sources (read on 2026-10-12)
- TellMel, https://tellmel.ai/ ; Life-Story.ai, https://life-story.ai/ ; Storyworth Family Calls,
  https://help.storyworth.com/en_US/family-calls ; MILA Stories,
  https://dealroom.co/news/142511-mila-stories-raises-800k-pre-seed-to-turn-whatsapp-chats-into-books-with/ ;
  TellKin, https://apps.apple.com/app/id6776359055 ; KeepOfEchoes (Record Together, no coaching stated),
  https://apps.apple.com/app/keepofechoes/id6756069881 ; Roots On Click, https://rootsonclick.com
- Memoirji, from a search summary only:
  https://memoirji.com/blog/life-story-ai-interviewer-role/
- Event and keeper release, read by the research agent and not re-checked: SafeBeyond, https://www.thedigitalbeyond.com/online-services-list/safebeyond/ ;
  Afterlife AI, https://www.afterlife.ai/best-app-to-record-grandparents-stories
