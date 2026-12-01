# Slice 22: Weekly question and answer links

Issue: [#29](https://github.com/SamuelLClemens/time-capsule/issues/29).

**Build order:** built right after slice 21. Add the access test "a story told by a person without an account" here.

Read also: `docs/plan/product.md`, `docs/plan/interviewing.md`, `docs/plan/data.md`, `docs/plan/security.md`, `docs/plan/legal.md`, `docs/plan/languages.md`.

- **Goal:** people who opt in get one gentle question a week by email, in their language, and answer it in
  the app with one tap; a circle member can send a private link that lets a person without an account
  answer an interview.
- **Files:** `migrations/0012_weekly_and_links.sql` (`email_prefs`, `answer_links`),
  `functions/api/email-prefs.js`, `functions/_lib/email.js`, `functions/api/answer/` (the link endpoints),
  `functions/_lib/answer-link.js` (`requireAnswerLink()`), `site/js/screens/answer.js`, the weekly sender (a
  scheduled Worker with a Cron Trigger; confirm first whether Pages Functions can run on a schedule), the
  email texts in `site/data/i18n/*.json`, `site/js/screens/settings.js`, `scripts/test_api.py`.
- **Decision:** the email provider, by a source-linked comparison: cost, deliverability, data region,
  one-click unsubscribe, and no tracking pixels.
- **You do:** create the email provider account, verify the sending domain, and store the key as a
  Cloudflare secret.
- **Done when:**
  - nobody gets email without opting in, and stopping takes one tap, from the email or from settings;
  - the email holds the question and a link that opens the interview at that question;
  - the email has no tracking pixel and no personal data beyond the first name;
  - a test email in Hebrew reads right to left;
  - a circle member creates an answer link for a person in the circle and shares it in any app; that person
    answers hands-free with no account, and nobody, the sender included, sees the story until the
    storyteller approves it;
  - the link reaches only that person's interviews and stories; it expires, the sender or a keeper can
    revoke it at once, and the person's AI use counts against the sender's allowance.
- **Verify:** test sends to a test address; the headers and body inspected; the database rows;
  `test_api.py` cases for a link used on another person's data, a revoked link, an expired link and the
  sender reading before approval, each answered with 404.
- **Size:** if this slice runs long, ship the weekly question first (`Refs #29`), then the answer links
  (`Closes #29`).
