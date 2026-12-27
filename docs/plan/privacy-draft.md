# Privacy page: DRAFT, hidden, not for publication

Status: DRAFT (B4-TERMS, 2026-12-08; checked against the code 2026-12-27). A short code-backed version is on the site (B4-D1, `#privacy`, keys `legal.privacy.*` in
`site/data/i18n`) marked "Draft, pending review"; this file keeps the fuller text and the owner fill-ins. The site version
makes no legal commitment and is for review by Omer Hanegbi or Omri Siri before it is made final. It says only what the code does; where a part must be switched on first, the sentence says so.
Square brackets mark facts only the owner can give. Legal item, owner decision, not
reviewed by a lawyer. Drafts, not legal advice. Counsel: Omer Hanegbi or Omri Siri. The owner reads and OKs it.
To read it as a screen: serve the project folder with `python3 -m http.server 8470`, then open
`http://127.0.0.1:8470/tools/privacy-preview/?doc=privacy` (`?doc=terms` and `?doc=consent` show the others).
When the owner signs, a later slice moves the text into `site/` with translations and a footer link.

## Privacy at be4now

be4now keeps the stories you write. This page says what is stored, where, who else receives it, and how you can take it out or have it deleted.

### Who is responsible
[OWNER: name and contact address of the person or company that runs be4now.]

### What is stored when you have an account
- Your account: your email address, the name and identifier the sign-in provider sent (the name becomes the name of your first profile), your language, and the date you joined.
- Your profiles: a name. The service can also hold a child profile with a year of birth; the app does not offer this on screen.
- Your stories: the text, the date you gave, the language and saved versions. A new version is saved when the words change, not when only the date changes.
- Trip titles. Photos you add (JPEG, with hidden file details removed) and the date each was taken. A place only if you choose to add one.
- Where the interviewer or writing help is switched on: interview questions and your answers, including answers about painful subjects, a short note on each interview, points to check, and a count of AI requests.
- Sign-in: a random code in a cookie. Only a one-way fingerprint of it is stored. A sign-in ends after 30 days, or after 7 days without use. Data for a sign-in in progress can be used for 10 minutes; expired data is cleared when a later sign-in starts.

### Network address
Where limits on repeated requests are switched on (sign-in, account, photos and service checks), with or without an account, we keep a one-way fingerprint of your network address and a counter. Old entries are cleared when new requests arrive. The fingerprint is not secret-keyed, so we do not promise that it cannot be traced back.

### What stays on your device
- Words and interview answers not yet in your account, and photos waiting to be sent.
- Your language, text size, typing choice and interview choices; which account is signed in; a copy of the app's own files.
- Signing out or deleting your account clears that account's waiting words and photos from this device. Your language, text size and other choices stay.
- Words written without an account stay on this device. They are added to an account only if you say yes.
- Two cookies, both only for sign-in: one lasts 30 days, the other 10 minutes.

### Where it is kept
- The host is Cloudflare. It serves the app and holds the database and the private file storage.
- [OWNER: region. Not set or verified in the settings. Do not publish a region until it is confirmed.]

### Who else receives something
- Cloudflare, as host, receives the technical details of each request, such as the network address. [OWNER: confirm against Cloudflare's own terms.]
- The sign-in provider. You sign in on its page; we never see a password.
- Where the interviewer or writing help is switched on: Anthropic's AI service, only after you press the button that starts an interview or asks for help. It can receive your answers or your story, what an interview started from, notes from up to five earlier interviews and, for points to check, parts of up to eight other stories.
- If you dictate, your browser may send your voice to its maker. Reading aloud may use an online voice, which receives the text. The app stores no sound.
- Our own pages add no analytics or advertising and load no outside scripts, fonts or images.

### Your choices
- Download everything listed in one zip file: account, profiles, stories, versions, interviews, notes, points to check and photos. Photo files beyond 40 MB in total are listed but not included. Sign-in records, request counters, AI use counts and the quoted words behind a point are not included.
- Delete one story: right after you delete it, My stories offers Undo delete and Delete for good. Once you leave that page, the app offers neither.
- A story deleted but not for good stays stored. Where automatic clean-up is switched on, it is erased after 30 days, and its id and the date of erasure are kept.
- Delete for good removes the story, its versions and its photos. Words quoted from it in a point to check on another story may stay stored. During an interview you can leave out an answer. Other interview answers and notes stay until you delete your account; a note can also be deleted on its own.
- Delete your account: your account, profiles, stories, versions, interviews, points, your AI use counts, files and sign-ins are removed from the live service at once, and this account's waiting words are cleared from this device. Erasure ids from automatic clean-up stay.
- Your record at the sign-in provider is removed only where that step is set up. [OWNER: how it is removed otherwise.]
- Recovery copies that the database provider keeps are not edited; they expire on their own schedule. [OWNER: your decision of 2026-12-08: at most 30 days. Do not publish "30 days" until the backup plan is in force and checked.]
- To ask a question: [OWNER: contact address].

### Who can read your stories
- Through the app, only the account a profile belongs to. Another account's story answers as if it did not exist. There is no sharing and no public page.
- Stories are stored as plain text. The people who run and host the service are able to read what is stored. [OWNER: say so, or change the design (privacy design, section 3).]

### Security in plain words
Traffic uses HTTPS. Each request for stored data is checked against the signed-in account. The file storage is private.

### Changes
[OWNER: how people are told of a change.]

## Not written as promises: what the code cannot back yet (for the owner; delete this part before publishing)
- "Erased from every copy within 30 days." No code or setting enforces it (`backup-plan.md`).
- "Your data stays in the EU." The region is not set or verified (`privacy-design.md`, section 1).
- "No analytics." Cloudflare Web Analytics may be added at the edge; switching it off was not verified. The sentence above covers only our own pages.
- How long Cloudflare keeps request logs is not known.
- "Deleting a story deletes its interview summary." It does not.
- Automatic clean-up of deleted stories and provider record removal depend on settings that are not in place on the live site.
- Who runs be4now, the contact address and how people are told of a change: facts only the owner has.
- Voice recordings, email, sharing and keepsakes are not built.
