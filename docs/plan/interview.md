# Interview record (verbatim)

**Round 1**
- Project: "a new app"
- Device: "Both equally"
- Offline: "Later, as a planned slice"
- Hosting: "Cloudflare Pages"

**Round 2**
- Purpose:
  > It is an app that helps the user tell their stories
  > For all ages and designed to make it easier for people of all ages share their stories, their histories and their journeys or tales
  > It is like a time capsule for users to be able share about their lives with others or just for themselves to have a record for themselves
  > Users can record or write or (very importantly) be interviewed and then a story is created by ai
  > Meaning that the user writes a story or speaks one or is interviewed and the conversation is long enough that the users stories are able to be written from their words.
  > This must work for the elderly as well as a 5 year old so the interface has to be very very simple.
  > The design should be very simple and nothing can be overwhelming to the users
  > The site needs to be able to interview the user at the push of a button from the users end and the process must be smooth and simple and not overwhelming at all
  > the users can also upload pictures and other things to enhance the story
  > At the end the user can choose from different delieverables that they might want their stories to be in the form of so as an example, the user is interviewed and the stories are written and they add photos now they can choose to have that all developed into a graphic novel for their teen child to read or a comic book or a novel or a ...
  > the idea is to help people create a volume of work of their live stories and then be able to share that in a lot of ways so it can be as interesting and engaging as possible for the people that love them
  > a way to share your life story with people to leave after you are gone, or to share your travel adventures with friends and other family or to share your summer vacation with the other kids in your daycare, for all ages and for all people
- Users: "the public but I think the user needs to log in to have a place to store all this information about then in a secure and safe way but also in a way that they can have hundreds of stories and pictures that are theirs"
- Content: "the info comes from users but an example to show them how it works would be good too and a tutorial, it needs to be suitable for the most tech illiterate people out there." and "People enter it"
- User data: "On the device (Recommended)" (superseded in round 3)

**Round 3**
- Storage: "Sign-in + private cloud (Recommended)"
- Audience: "Anyone, publicly"
- Feel: "1 but nastagic and should make you feel like home and maybe as you use it and it learns about you it starts to change the way it looks to make you feel more confortable all the time" ("1" is "Warm and calm")
- Name: "3 for now, but we need to come up with a name that is also an available domain" ("3" is "Time Capsule")

**Plan review 1:** "design should be very nostalgic and like the retro nasa poster from mekonging"

**Plan review 2:**
> needs to work in several languages and the user needs to be able to record and have it come out as text and write and have it be read to them
> needs to be fully accessable for the elderly
> young user can use it as a journal with pictures
> the feature of the app recording your location can be useful for the users who are using it to record their trip in real time with photos
> Basically in the end the app wants to be able to enable the user to document anything the user wants and uses all the ways it can to make that easier for the user and in the end the app produces many different kinds of nicely organized deliverables like a photobook organizer with text, travel book, birth journey, autobiography, vinyets in the key of life, graphic novel, comic book, childrens book, chapter book, etc

**Round 4**
- Languages: "Hebrew, Spanish, English, Russian, Chinese, German, French, and any other major language I am missing."
- Illustrated formats: "Right after launch (Recommended)"
- Children: "Profiles under a parent (Recommended)"
- Costs: "Free with monthly limits (Recommended)"

**Defaults stated in chat, not contested**
- The first end-to-end flow: one button, a spoken AI interview, a written story.
- Location is opt-in and private, and stays out of shared keepsakes unless the person adds it.
- A web app cannot trace a route while the phone is locked; that needs a phone app later.

**After the kickoff (2026-10-10)**
- Type checking: "JSDoc + tsc in CI (Recommended)", chosen over TypeScript files for the server and over no
  type checking.

**Round 5 (2026-10-10): GitHub, research, the plan and the split**
- Request: "competative analasys first and then improvements to the plan and then improvements to the pr and then I can merge them but before all that lets set up a whole thing in git hub and do all that and set it up properly and then the other things and much more"
- GitHub plan (branch rules on a private repository need GitHub Pro): "what would you do if you want to keep it yours and private but dont want to pay unless it is successful". The answer, approved with the plan: stay on GitHub Free and private with free safeguards; upgrade to Pro when the app earns money or a second person gets write access.
- Tracking: "Issues, milestones, board (Recommended)"
- Competitive analysis: "Verify the closest rivals (Recommended)", "Positioning", "Pricing benchmark", "Shareable page"
- Plan changes: "users can also have other people using the app share stories about them and vs versa and a family tree can get created and all the stories inform the family story or the best friends stories coauthored and more features", "Launch promises (Recommended)", "Weekly question", "Family asks questions", "After-launch list"
- Sequencing: "Core before, tree after (Recommended)"
- Consent: "That person approves (Recommended)"
- Plan review: "break the project up into parts that when we edit those parts you don't need to read the entire project everytime but rather just the sections that we need edit"
- PRs #1 and #2: "You merge them now (Recommended)"

**Round 6 (2026-10-11): the interview and editing**
- Request: "app needs to be able to verbally and text interview people to get them to share more and to share at all in some cases and then it needs to edit and let the user edit the work interview me with any questions and lets keep moving forward"
- Spoken interview: "Hands-free turns (Recommended)"
- Follow-ups: "1 and 4", that is "Follow their lead (Recommended)" by default and "Each person chooses" as a setting (Gentle, Follow my lead, Deep).
- Reaching people who would not share: "Answer from a link", "Sit together", "Memory triggers", "Off the record"
- Editing: "Plus AI suggestions", which includes typing and telling the AI what to change.
- Ending a hands-free answer, asked because hands-free turns as first offered broke the CLAUDE.md rule that silence never ends an answer: "Ask before moving on (Recommended)"
- Defaults stated in chat, not contested: talking and typing mix at any answer; skip, pause and stop always work, and nothing is shared until the storyteller chooses; the interviewer never raises painful topics and shows where to get help if someone may harm themselves; a summary of earlier interviews that the person can read and delete; a short draft after the first few answers; edits never change the original transcript or recording; an approval covers one version.

**Slice 1 session (2026-10-11): deploys and the name**
- Cloudflare Pages: "I think 1 if I understand but lets do what ever you need to do to make this the best site doing this out there and the only, even if we need to add features, such that no other site offers" ("1" is "Not yet, continue without it")
- Search engines: "Yes, noindex until launch (Recommended)"
- Cloudflare account and GitHub access: "Yes, signed in in Chrome (Recommended)" and "Yes, only time-capsule (Recommended)"
- Project name: "still need to come up with a name. I will do that before we do anythin that locks in a name. we should do a session to ocme upw ith a name"
- Deploy under a codename: "Wait for the naming session (Recommended)"; order: "Differentiation first, then naming (Recommended)"
- Questions: "when ever you need something from me please interview style ask so it never holds things up and please make that a rule"

**Round 7 (2026-10-12): what no other product offers**
- Request: "add Told to the competitor research and do a better competitor analys"
- Coverage: "we need to find what separates this site or come up with what does and we need a unique app that is better and more useful than everything else out there and available", with all four areas: the feature matrix, a sweep for 2026 entrants, review mining, and measured accessibility and languages. Depth: "Focused (Recommended)".
- One sentence: "all of the above but we need to get better so that we have something to say that no other site can say" (the options: our family's stories in everyone's language; a real time capsule; anyone can tell any story and it becomes anything; the easiest for the oldest and the youngest)
- New ideas: "all of the above and more so that we have something special that no other site offers": read and hear it in your own language; sealed time capsules; life map and timeline; answer by phone call at launch.
- First users: "I think 1 and 3 and also 2 and 4 but lets focus on the group that this app benifits the most" (1 multilingual families, 2 grandparents set up by an adult child, 3 parents and young children, 4 travellers)
- Launch: "All of them before launch"
- Decision 10, the claim (after the round 7 analysis): "this is hard because I think we are still trying to figure this out. our silver bullet feature can't be the languages because anyone can add that to their app in a day and beat us out it can't be that we are free again the competition could do that too. We need something that really makes us stand out and that is a killer feature that is the silver bullet and solves a painpoint we need to figure that out and then we will know the claim that should lead"
- Decision 10, the audience: "refer to the last answer and lets come up with a strategy"
- New ideas for the launch: "Consent before anyone is contacted (#46)", "A family word list for translations (#47)", "Answer on paper (#45)"
- Next step: "Fresh Opus session (Recommended)"

Round 8 onwards: `interview-2.md`.
