# Email providers for the weekly question (slice 22)

Decision input for the owner, read from official pages on 2026-12-04. NOT FOUND means the page read did not say;
ESTIMATED means our arithmetic or reasoning. No account or secret was used. Legal and consent questions go to
Omer Hanegbi or Omri Siri.

## What the slice needs
Opt-in weekly question, one tap to stop, no tracking pixel, first name only, Hebrew right to left
(`docs/plan/slices/22-weekly-question.md`). Volumes compared: 100, 1,000 and 10,000 recipients a week, which is about
430, 4,300 and 43,000 emails a month (ESTIMATED: weeks x 4.33).

## Candidates
Cloudflare Email Service, Resend, Amazon SES, Postmark, Mailgun. Brevo was not assessed: its pricing page and help
center could not be read (https://www.brevo.com/pricing/ rendered no prices; https://help.brevo.com/ returned 403).
SendGrid was not assessed.

## Price per month, sending only (USD)
Cloudflare also needs Workers Paid ($5, see the scheduling section), which is shown separately.

| Provider | 100 a week | 1,000 a week | 10,000 a week | Source |
|---|---|---|---|---|
| Cloudflare Email Service | $0 (inside 3,000 included) | about $0.46 | about $14.00 | https://developers.cloudflare.com/email-service/platform/pricing/ |
| Resend | $0 (Free: 3,000 a month, 100 a day) | $20 (Pro) | $20 (Pro, 50,000 included) | https://resend.com/pricing |
| Amazon SES | about $0.07 | about $0.69 | about $6.88 | https://aws.amazon.com/ses/pricing/ |
| Postmark | $15 (Basic; Free is 100 a month) | $15 | about $57.60 to $74.40 (ESTIMATED, plan rates times 33,000 extra) | https://postmarkapp.com/pricing |
| Mailgun | $0 (Free: 100 a day) | $15 (Basic) | $35 (Foundation, 50,000 included) | https://www.mailgun.com/pricing/ |

Notes:
- Cloudflare: "3,000 included per month, then $0.35 per 1,000 emails" on Workers Paid; 1,300 extra is about $0.46,
  40,000 extra is $14.00. On Workers Free, sending works only to verified addresses, so real recipients need Paid.
- SES: Essentials plan, $0.16 per 1,000; arithmetic ours. Pro and Enterprise add $105 and $500 a month, not needed.
  The page names no per-email free tier, only up to $200 of Free Tier credits for new AWS customers.
- Postmark has no tier between 100 and 10,000 emails a month (same page); the 43,000 figure is ours.

## Deliverability and domain verification
- Cloudflare: onboarding adds MX and SPF on `cf-bounce.<domain>`, a DKIM TXT on `cf-bounce._domainkey.<domain>`, and a
  DMARC TXT `v=DMARC1; p=reject;` only if none exists. Cloudflare DNS is required.
  https://developers.cloudflare.com/email-service/configuration/domains/ and
  https://developers.cloudflare.com/email-service/get-started/send-emails/. The service is labelled Beta
  (https://developers.cloudflare.com/email-service/). New accounts start with a "conservative daily quota"
  (https://developers.cloudflare.com/email-service/platform/limits/), size unpublished. Reputation record: NOT FOUND.
- Resend: verify a domain; sending from a subdomain is recommended; DMARC is a TXT at `_dmarc` that you add
  yourself, start at `p=none`. https://resend.com/docs/dashboard/domains/introduction and
  https://resend.com/docs/dashboard/domains/dmarc.md. Exact record values: NOT FOUND on the pages read.
- Amazon SES: three Easy DKIM CNAMEs; optional custom MAIL FROM with one MX and an SPF TXT;
  https://docs.aws.amazon.com/ses/latest/dg/creating-identities.html and
  https://docs.aws.amazon.com/ses/latest/dg/mail-from.html. New accounts start in a sandbox (200 messages a day, 1 a
  second, verified recipients only); leaving it takes a request, first answer "within 96 hours"
  (https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html). DMARC page not read.
- Postmark: DKIM TXT plus an optional Return-Path CNAME; SPF "no longer necessary"
  (https://postmarkapp.com/developer/api/domains-api). New accounts are manually vetted
  (https://postmarkapp.com/message-streams).
- Mailgun: records NOT FOUND (documentation page returned no content).
- Mailbox rules: Gmail and Yahoo from February 2024 need SPF or DKIM and spam rate under 0.3% for everyone; above
  5,000 messages a day to Gmail they add SPF and DKIM, DMARC (policy may be none) and one-click unsubscribe for
  marketing and subscribed messages. https://support.google.com/a/answer/81126 and
  https://senders.yahooinc.com/best-practices/. Our volumes are below 5,000 a day, but the weekly question is a
  subscribed message, so one-click unsubscribe is the safe design (ESTIMATED reading).

## One-click unsubscribe (List-Unsubscribe-Post)
RFC 8058 needs one HTTPS URI in `List-Unsubscribe`, the header `List-Unsubscribe-Post: List-Unsubscribe=One-Click`,
and a DKIM signature covering both headers; the POST endpoint must not redirect (https://www.rfc-editor.org/rfc/rfc8058).
- Cloudflare: both headers are on the allowlist, "Always DKIM-signed per RFC 8058", HTTPS required.
  https://developers.cloudflare.com/email-service/reference/headers/. Best documented of the five.
- Resend: custom `headers` field supported; its page says bulk mail needs both headers
  (https://resend.com/docs/dashboard/emails/add-unsubscribe-to-transactional-emails). The example shows only
  `List-Unsubscribe`; passing the Post header is not shown. Confirm in the test send.
- SES: supports one-click and lets you set both headers yourself
  (https://docs.aws.amazon.com/ses/latest/dg/sending-email-subscription-management.html). Its own list management
  adds links only for single-recipient sends and cannot add them if you sign the mail yourself.
- Postmark: custom `Headers` array exists (https://postmarkapp.com/developer/api/email-api); mention of the two
  unsubscribe headers: NOT FOUND.
- Mailgun: NOT FOUND (no documentation read).

## Tracking pixels
- Cloudflare: NOT FOUND on the pages read (overview, pricing, limits, domains, deliverability, headers, REST API). No
  page says it adds a pixel or rewrites links. The observability pages were not read. Verify by inspecting a test mail.
- Resend: "Open and click tracking is disabled by default for all domains"; set per domain, not per message.
  https://resend.com/docs/dashboard/domains/tracking
- SES: open tracking works only when a configuration set publishes open events; send without one and no pixel is
  added. https://docs.aws.amazon.com/ses/latest/dg/faqs-metrics.html
- Postmark: `TrackOpens` default false; link tracking default None.
  https://postmarkapp.com/developer/user-guide/tracking-opens/tracking-opens-per-email and
  https://postmarkapp.com/developer/user-guide/tracking-links
- Mailgun: default NOT FOUND.

## Data region
- Cloudflare: NOT FOUND on any Email Service page read. Previews of sent mail are kept about seven days and can be
  turned off per domain (domains page above).
- Resend: sending regions US, Ireland, Sao Paulo, Tokyo, but "All account data ... is stored in the United States
  regardless". https://resend.com/docs/dashboard/domains/regions.md
- SES: you pick a region per identity, including Frankfurt (eu-central-1) and Tel Aviv (il-central-1; no SMTP endpoint
  there). https://docs.aws.amazon.com/general/latest/gr/ses.html
- Postmark: US hosted, no EU servers planned. https://postmarkapp.com/eu-privacy
- Mailgun: US or EU, "hosted within both regions". https://www.mailgun.com/pricing/
- Whether any region is acceptable is a privacy and legal question: Omer Hanegbi or Omri Siri.

## Cloudflare Email Service as a candidate
For: one vendor with the rest of the stack; the Workers binding needs no API key (a REST API token also exists,
https://developers.cloudflare.com/email-service/api/send-emails/rest-api/); best-documented one-click headers; cheap.
Against: Beta; daily quota starts conservative and is unpublished; tracking and data region undocumented; it describes
itself as transactional, and says to send "only messages tied to a recipient's transaction"
(https://developers.cloudflare.com/email-service/concepts/deliverability/). An opted-in weekly question is a gray
area and no page bans it. Ask Cloudflare support or test before launch (ESTIMATED risk).

## Can Pages Functions send on a schedule?
No, not by documentation. The Pages Functions reference lists only request handlers, no `scheduled` handler
(https://developers.cloudflare.com/pages/functions/api-reference/), and Cloudflare advises Workers for new full-stack apps
because they include "Cron Triggers" (https://developers.cloudflare.com/pages/functions/). No sentence says "Pages cannot
use cron", so this is an inference (ESTIMATED). Use a separate Worker with a Cron Trigger
(https://developers.cloudflare.com/workers/configuration/cron-triggers/; UTC; changes take up to 15 minutes). Pages can
call it by service binding, and D1 and R2 bind in both products
(https://developers.cloudflare.com/pages/functions/bindings/). That the Worker may share the same D1 and R2 is NOT
stated in one sentence (ESTIMATED). Limits (https://developers.cloudflare.com/workers/platform/limits/): Free allows
50 subrequests per run and 10 ms CPU, and D1 and R2 calls count as subrequests; Paid allows 10,000 and up to 15 minutes
per scheduled run. Even 100 recipients need about 100 provider calls plus database calls, so budget Workers Paid ($5 a
month, https://developers.cloudflare.com/workers/platform/pricing/) for any provider (ESTIMATED).

## Recommendation
1. Choose Cloudflare Email Service, behind a thin `functions/_lib/email.js` so the provider can change. Reasons: lowest
   total cost at 10,000 a week (about $19 including Workers Paid), no stored key, and verified support for one-click
   unsubscribe. Accept it only if the pre-launch test shows no pixel, no rewritten links and a workable daily quota.
2. Fallback if the test fails or Cloudflare says the weekly question is out of scope: Resend (tracking off by default,
   simple setup, $0 to $20). Choose Amazon SES instead only if an EU or Israel region is required: cheapest, but it
   needs sandbox approval and more records.
3. Do not choose Postmark (price jump, US only) or Mailgun (documentation unread) now.

Open questions for Omer Hanegbi or Omri Siri: consent wording and records for the weekly opt-in, and whether
a US-stored or undocumented data location is acceptable for names and email addresses.

## Owner steps (the owner types every value; Claude never does)
1. Confirm the sending domain's DNS is on Cloudflare (required). Use a subdomain such as `mail.be4now.com`
   (be4now.com ownership is open per `docs/HANDOFF.md`; settle that first).
2. In the Cloudflare dashboard, switch the account to Workers Paid ($5 a month).
3. In Email Service, onboard the sending domain. Cloudflare adds the records below; approve each one:

| Host | Type | Value |
|---|---|---|
| `cf-bounce.<domain>` | MX | shown by the dashboard |
| `cf-bounce.<domain>` | TXT | `v=spf1 include:_spf.mx.cloudflare.net ~all` |
| `cf-bounce._domainkey.<domain>` | TXT | shown by the dashboard |
| `_dmarc.<domain>` | TXT | `v=DMARC1; p=reject;` (added only if absent; prefer `p=none` first) |

4. Secrets (Cloudflare secrets, typed by the owner in the dashboard or `wrangler secret put`):
   - `EMAIL_LINK_SIGNING_KEY`: a long random string for the unsubscribe and answer links. Needed for every provider.
   - With the Workers binding no email key is needed. If the REST API is used instead: `CF_EMAIL_API_TOKEN`
     (send-permission token) and `CF_ACCOUNT_ID`.
   - If the Resend fallback is chosen: create the account, verify the subdomain with the records the dashboard shows, and
     store `RESEND_API_KEY`.
5. Send a test mail to an address the owner controls, then give the builder the raw headers to check: no pixel, no
   rewritten links, `List-Unsubscribe` and `List-Unsubscribe-Post` present and DKIM-signed.
6. Ask Cloudflare support, in writing, about the daily quota for a new account and whether an opted-in weekly question
   is accepted use. Record the answer here.
