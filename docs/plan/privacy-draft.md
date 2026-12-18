# Privacy page: DRAFT, hidden, not for publication

Status: DRAFT (B4-TERMS, 2026-12-08). A short code-backed version is on the site (B4-D1, `#privacy`, keys `legal.privacy.*` in
`site/data/i18n`) marked "Draft, pending review"; this file keeps the fuller text and the owner fill-ins. The site version
makes no legal commitment and is for review by Omer Hanegbi or Omri Siri before it is made final. It says only what the code on `main` does today. `[PRODUCT]` is the product name: the later rename is
one search and replace. Square brackets mark facts the owner must fill in. Legal item, owner decision, not
reviewed by a lawyer. Drafts, not legal advice. Counsel: Omer Hanegbi or Omri Siri. The owner reads and OKs it.
To read it as a screen: serve the project folder with `python3 -m http.server 8470`, then open
`http://127.0.0.1:8470/tools/privacy-preview/?doc=privacy` (`?doc=terms` and `?doc=consent` show the others).
When the owner signs, a later slice moves the text into `site/` with translations and a footer link.

## Privacy at [PRODUCT]

[PRODUCT] keeps the stories you write. Today you are the only person who can open a story through the app. This page says what is stored, where, who else touches it, and how you
can take it out or have it deleted.

### Who is responsible
[OWNER: name and contact address of the person or company that runs [PRODUCT].]

### What we store about you
- Your account: the email address you signed in with, the name the sign-in provider sent (it becomes the name of
  your first profile), the provider's identifier for you, your language, and the date you joined.
- Your profiles: a name and, for a child profile, a year of birth. A parent creates and owns child profiles.
- Your stories: the text, the date you gave, the language, and every saved version of the text. A story you
  delete can be brought back until you delete it for good, so it stays stored until then.
- Your sign-in: a random code in a cookie. We keep only a one-way fingerprint of it, with its start and end time.
- To limit repeated sign-in attempts we keep a one-way fingerprint of your network address and a counter. It
  cannot be turned back into the address, and it is deleted within minutes. We do not store your address itself.
- Not built yet, so not stored today: photos, voice recordings, location, AI summaries, keepsakes. This page will
  be updated before any of them is switched on.

### What stays on your device
- Words you typed and have not yet reached your account (`tc.drafts`), and a version marker (`tc.schema`). Signing
  out or deleting your account removes them from the device.
- Your language and text size. They belong to the device, are not sent to us, and stay after you sign out.
- Two cookies, both needed to sign in and never used for tracking: the sign-in cookie (30 days) and a short
  cookie that lasts 10 minutes while you are being sent to the sign-in provider and back.

### Where it is kept
- Our host is Cloudflare. Pages serves the app, D1 holds the database, R2 holds files. The file bucket is private.
- [OWNER: region. The plan says the data stays in the EU, but the database and bucket region are not set or
  verified in the settings today. Do not publish a region until it is confirmed.]

### Who else is involved
- Cloudflare, as host. It handles the technical details of every request (such as the network address) to deliver
  the page. We do not read or store them. [OWNER: confirm against Cloudflare's own terms.]
- The sign-in provider (Auth0). You sign in on its page, with an email code or with Google if offered. We receive
  your verified email address, your name and an identifier. We never see a password.
- Our own pages add no analytics or advertising and load no outside scripts, fonts or images.
- No AI service is called today. This page will name each one before it is used.

### Your choices
- Download everything: one zip file with your account, profiles, stories, every version and any files.
- Delete one story for good: the story and its versions are erased at once.
- Delete your account: your account, profiles, stories, versions, files and sign-ins are erased from the live
  service at once, and this device is cleared.
- A story you delete (not yet "for good") stays stored, and you can bring it back, until you delete it for good.
  Nothing erases it by itself today.
- What may remain after a delete: the database provider keeps recovery history for a limited time. We do not edit
  those copies; they expire on their own schedule. [OWNER: owner decision, 2026-12-08: at most 30 days. Do not
  publish "30 days" until the backup plan is in force and checked (see the list at the end of this page).]
- Your account at the sign-in provider is a separate record. Deleting your [PRODUCT] account does not remove it.
  [OWNER: how it is removed on request.]
- To ask a question or use a right not covered above: [OWNER: contact address].

### Who can read your stories
- Through the app, only you, and the parent who owns a child's profile. Another person's story answers as if it did
  not exist. There is no sharing, no circle and no public page yet.
- Stories are stored as plain text in our database. They are not locked so that only you hold the key. The person
  who runs [PRODUCT] and Cloudflare, who host it, are able to read what is stored. [OWNER: say so, or change the design (privacy design, section 3).]

### Security in plain words
- Everything travels over HTTPS. Every request is checked against the signed-in person, and someone else's story
  looks the same as one that does not exist. The file bucket is never public.

### Changes
[OWNER: how people are told of a change.]

## Not written as promises: what the code cannot back yet (for the owner; delete this part before publishing)
- "Everything is erased from every copy within 30 days." No code or setting enforces it. Database recovery history is
  7 or 30 days by plan, and the second copy of the backup plan does not exist yet (`backup-plan.md`).
- "Your data stays in the EU." The region of the database, the file bucket and the sign-in tenant is not set or
  verified (`privacy-design.md`, section 1).
- "No analytics." Cloudflare Web Analytics may be injected at the edge; the owner decided to switch it off, and that
  was not verified. The sentence about no analytics covers only our own pages and scripts.
- How long Cloudflare keeps request logs, and whether persistent logs are on, is not known.
- Deleting your account does not remove your record at the sign-in provider; no removal step exists.
- Who runs [PRODUCT], the contact address and how people are told of a change: facts only the owner has.
- Photos, voice, location, AI helpers, email and sharing are not built. Each needs its own sentence before it is
  switched on.
