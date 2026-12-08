# Privacy page: DRAFT, hidden, not for publication

Status: DRAFT. The page is not linked and not part of `site/`, so it is not reachable in production. It describes
only what the code does on the day it was written (2026-12-08, `main` plus B4-P8). Square brackets mark facts the
owner must fill in or confirm; nothing here is legal advice, and the owner signs the final wording.
To read it as a screen: `python3 -m http.server 8470` in the project folder, then open
`http://127.0.0.1:8470/tools/privacy-preview/` (the preview tool is not in `site/` either).
When the owner signs, a later slice moves the text into `site/` with translations and a footer link.

## Privacy at be4now

be4now keeps the stories you write. This page says what is stored, where, who else touches it, and how you
can take it out or have it deleted.

### Who is responsible
[OWNER: name and contact address of the person or company that runs be4now.]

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
- No analytics, no advertising and no outside scripts, fonts or images are loaded on our pages.
- No AI service is called today. This page will name each one before it is used.

### Your choices
- Download everything: one zip file with your account, profiles, stories, every version and any files.
- Delete one story for good: the story and its versions are erased at once.
- Delete your account: your account, profiles, stories, versions, files and sign-ins are erased from the live
  service at once, and this device is cleared.
- What may remain after a delete: the database provider keeps recovery history for a limited time, and a backup
  copy may be added later. We do not edit those copies; they expire on their own schedule. [OWNER: the length of
  time, once decided and checked. The plan's position is "within 30 days". Do not state it until it is true.]
- Your account at the sign-in provider is a separate record. Deleting your be4now account does not remove it.
  [OWNER: how it is removed on request.]
- To ask a question or use a right not covered above: [OWNER: contact address].

### Security in plain words
- Everything travels over HTTPS. Every request is checked against the signed-in person, and someone else's story
  looks the same as one that does not exist. The file bucket is never public.

### Changes
[OWNER: how people are told of a change.]
