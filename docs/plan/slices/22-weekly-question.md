# Slice 22: Weekly question

Issue: [#29](https://github.com/SamuelLClemens/time-capsule/issues/29).

Read also: `docs/plan/product.md`, `docs/plan/security.md`, `docs/plan/legal.md`, `docs/plan/languages.md`.

- **Goal:** people who opt in get one gentle question a week by email, in their language, and answer it in
  the app with one tap.
- **Files:** `migrations/0011_email_prefs.sql`, `functions/api/email-prefs.js`, `functions/_lib/email.js`, the
  weekly sender (a scheduled Worker with a Cron Trigger; confirm first whether Pages Functions can run on a
  schedule), the email texts in `site/data/i18n/*.json`, `site/js/screens/settings.js`.
- **Decision:** the email provider, by a source-linked comparison: cost, deliverability, data region,
  one-click unsubscribe, and no tracking pixels.
- **You do:** create the email provider account, verify the sending domain, and store the key as a
  Cloudflare secret.
- **Done when:**
  - nobody gets email without opting in, and stopping takes one tap, from the email or from settings;
  - the email holds the question and a link that opens the interview at that question;
  - the email has no tracking pixel and no personal data beyond the first name;
  - a test email in Hebrew reads right to left.
- **Verify:** test sends to a test address; the headers and body inspected; the database rows.
