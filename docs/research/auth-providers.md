# Sign-in providers for be4now (slice 6 evidence)

Researched 2026-12-04 for the owner's decision in slice 6 (issue #13). No accounts were created and no code
was written. Every claim carries a source URL; `ESTIMATED` and `UNSOURCED` mark what could not be confirmed.
Pricing pages showed no effective date. Prices and limits change: recheck on the day of the decision.

## What the app needs
- Passwordless email code, Google and Apple sign-in, on a provider-hosted page (no third-party script on our
  pages, CSP `'self'`); `docs/plan/architecture.md` (sign-in row).
- OIDC authorization code with PKCE, then our own HttpOnly session cookie, from a Cloudflare Pages Function
  with no vendor SDK.
- EU-only data position for users (`docs/plan/legal-answers.md`, "Data location"): the region of the
  provider's user store matters. Whether a provider fits that promise is a legal question for Omer Hanegbi or
  Omri Siri, not answered here.
- An allowlist until launch. Accessibility of the hosted page matters because the audience includes older users.

## Providers read
Seven were read: Auth0, Clerk, WorkOS AuthKit, Amazon Cognito, Kinde, Stytch, Firebase Authentication with
Identity Platform. Stytch and Firebase fail the hosted-page rule (below) and are excluded early.

## Cost at 100 and 10,000 monthly active users (MAU)
| Provider | Free limit | At 100 | At 10,000 | Source |
|---|---|---|---|---|
| Auth0 | 25,000 MAU, unlimited social, passwordless, one custom domain | $0 | $0 | https://auth0.com/pricing |
| Clerk | Hobby 50,000 retained users, 3 social connections | $0 | $0 (Pro $25 per month optional) | https://clerk.com/pricing |
| WorkOS AuthKit | first 1,000,000 MAU free | $0 | $0 | https://workos.com/pricing |
| Cognito | Essentials 10,000 MAU free, then $0.015 per MAU | $0 | $0 (at the limit) | https://aws.amazon.com/cognito/pricing/ |
| Kinde | Free 10,500 MAU (prices "indicative") | $0 | $0 | https://kinde.com/pricing/ |
| Stytch | 10,000 MAU free, overage not published | $0 | $0 (at the limit) | https://stytch.com/pricing |
| Firebase / Identity Platform | "no-cost up to 50K MAUs", rates beyond not found | $0 | $0 | https://firebase.google.com/pricing |

- Auth0 paid plans begin at 500 MAU: Essentials $35 per month, Professional $240 per month; at 10,000 MAU
  Essentials is $700 and Professional $1,600 per month (https://auth0.com/pricing). The free plan covers the
  10,000 mark, so the cliff matters only past 25,000 users or if the free plan changes.
- Cognito: social users bill as direct users; the $0 figure assumes Essentials. Email sending is billed
  separately through SES (https://aws.amazon.com/cognito/pricing/).

## Feature fit
| Provider | Email code on hosted page | Google and Apple | Custom domain, free tier | Hosted page, no script on ours |
|---|---|---|---|---|
| Auth0 | Yes, Universal Login (https://auth0.com/docs/authenticate/passwordless/authentication-methods/email-otp) | Yes, unlimited social (https://auth0.com/pricing) | Yes, one (https://auth0.com/pricing) | Yes (redirect to the tenant domain) |
| Clerk | Yes (https://clerk.com/pricing) | Yes, 3 connections | Listed on Hobby (https://clerk.com/pricing) | UNSOURCED for the no-SDK flow |
| WorkOS | Magic Auth included (https://workos.com/pricing) | Social included, Apple UNSOURCED | Own domain $99 per month; free `authkit.app` subdomain (https://workos.com/changelog/custom-subdomains-for-authkit) | Yes (hosted UI) |
| Cognito | Essentials or Plus only (https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-sign-in-feature-plans.html) | Yes (https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools-managed-login.html) | Domain required; custom domain cost UNSOURCED | Yes (managed login) |
| Kinde | Yes, all plans (https://kinde.com/pricing/) | Yes, all plans | Yes, all plans (https://kinde.com/pricing/) | Yes |
| Stytch | UNSOURCED | UNSOURCED | No custom domain; $99 add-on | No: a Stytch component is mounted on our authorize page (https://stytch.com/docs/connected-apps/authorization-code-flow) |
| Firebase | FirebaseUI components | Apple needs a developer membership (https://docs.cloud.google.com/identity-platform/docs/web/apple) | UNSOURCED | No provider-hosted page found (https://docs.cloud.google.com/identity-platform/docs/web/oidc) |

- Auth0's default email provider is "designed solely for testing purposes"; real emails need our own SMTP
  sender and a From address outside auth0.com (same Auth0 email OTP page). Every provider with email codes
  needs a sender domain configured, so this is a shared owner step, not a differentiator.
- Apple sign-in always needs the owner's own Apple Developer account (Cognito documents App ID, Services ID,
  private key and Team ID: https://docs.aws.amazon.com/cognito/latest/developerguide/apple.html). The
  membership fee is ESTIMATED at $99 per year (not re-sourced today).

## Data region (EU-only position)
- Auth0: tenant region chosen at creation (US, EU or AU); EU data centres Dublin and Frankfurt. Source is an
  Auth0 community answer, not a policy page: https://community.auth0.com/t/countries-auth0-stores-data-in/70319
  and https://community.auth0.com/t/customer-data-locations/104690. Aggregate telemetry is held in the EU. An
  older post says the management dashboard may process data in the US (https://auth0.com/blog/auth0-customers-your-brexit-questions-answered).
  Treat as probable, not confirmed.
- Kinde: regions Sydney, Oregon, Quebec, Dublin and London; the choice is permanent per account
  (https://docs.kinde.com/get-started/learn-about-kinde/supported-data-regions). Sub-processors run in Australia,
  Ireland, the UK and the US (https://docs.kinde.com/trust-center/privacy-and-compliance/sub-processors/).
- Cognito: bound to an AWS Region such as Ireland or Frankfurt (ESTIMATED from AWS regional design; no page read).
- Clerk: no regional residency; US infrastructure, EU transfers under the Data Privacy Framework
  (https://clerk.com/security.md, https://clerk.com/legal/dpf.md). Fails an EU-only promise.
- Stytch: US servers only (https://stytch.com/docs/resources/policies/security-and-trust/compliance/data-compliance).
  Fails.
- WorkOS: no EU region found; a vendor blog describes authentication running outside the data region
  (https://workos.com/blog/data-residency-for-enterprise-saas). UNSOURCED as an EU option.

## Accessibility of the hosted page
- Auth0: VPAT 2.5 dated 2024-05-03 (https://www.okta.com/sites/default/files/2024-05/Okta_Customer_Identity_Cloud_Auth.0_VPAT.pdf)
  and a stated WCAG 2.2 AA audit of Universal Login (https://www.okta.com/blog/2024/05/customer-identity-cloud-and-accessible-authentication).
  The conforming UI was opt-in then; confirm it is on, then run axe on the real page (slice 6 verify).
- Kinde: "strives for" WCAG 2.1 AA, no VPAT (https://www.kinde.com/blog/accessibility/accessible-authentication/).
- Clerk, WorkOS, Cognito, Stytch, Firebase: no conformance statement found.
- Our own bar (`docs/plan/accessibility.md`) is measured by axe on the hosted page; no vendor claim replaces that.

## OIDC from a Pages Function, and the allowlist
- Cognito: OIDC issuer, code flow, RS256 tokens verifiable by JWKS (managed-login page above). Limit: iOS users
  who block all cookies cannot use managed login. A pre sign-up Lambda can reject users
  (https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-lambda-pre-sign-up.html).
- Kinde: OIDC discovery and a no-SDK guide (https://docs.kinde.com/developer-tools/about/using-kinde-without-an-sdk).
- Auth0: standard OIDC is expected (ESTIMATED; discovery page not read today). A pre-registration Action can
  deny sign-up, but a community report says it does not run for social connections
  (https://auth0.com/docs/customize/actions/explore-triggers/pre-user-registration).
- Clerk: native allowlist, sign-up only (https://clerk.com/docs/guides/secure/restricting-access); no-SDK flow
  UNSOURCED. WorkOS and Firebase: UNSOURCED.
- Decision for any provider: enforce the allowlist ourselves in the callback by checking the verified email
  claim against `AUTH_ALLOWLIST` before issuing a session. This works for every provider and needs no vendor
  feature. Spend one test on a Google sign-in from a non-listed address.

## Recommendation
Choose **Auth0 on the free plan with an EU tenant**; keep **Kinde (Dublin)** as the fallback.
1. Auth0 is the only candidate with all of: a hosted page, email code, Google and Apple, a free custom
   domain, an EU tenant, and a published accessibility audit (VPAT, WCAG 2.2 AA claim).
2. The free limit (25,000 MAU) is above the plan's early volume; Kinde's 10,500 is lower.
3. Risks to name: the EU residency evidence is community-level; counsel must confirm it fits the EU-only
   promise (Omer Hanegbi or Omri Siri). The paid cliff is steep ($700 per month at 10,000 MAU). Switching later
   is cheap because our code speaks plain OIDC and keeps its own session and user table.
4. Kinde wins if counsel wants a documented region page, or if the cost cliff is the main fear. Its
   accessibility is unaudited.
5. Cognito is a valid third option (cheap, AWS Region fixed) but its hosted page needs the most AWS setup and has no accessibility statement.
6. Clerk, Stytch, WorkOS, Firebase are not recommended (region, script on our page, or unsourced fit).

## Owner steps (the owner types every value; Claude never sees them)
After the owner's yes. Names are the exact Cloudflare Pages secret and variable names slice 6 will read.
1. Create an Auth0 account and a tenant in the **EU** region. The region cannot be changed later.
2. Create an application of type Regular Web Application. Set Allowed Callback URL to the preview and
   production `/api/auth/callback` addresses, and Allowed Logout URL to the site root.
3. Enable the passwordless email connection and set the email sender (own SMTP and domain). Enable Google;
   Apple needs the owner's Apple Developer account and its Services ID and key.
4. Turn on the accessible Universal Login experience and set the language list to the launch languages.
5. In Cloudflare Pages, Settings, Variables and Secrets, add:
   - `AUTH_ISSUER` (variable): the tenant domain URL.
   - `AUTH_CLIENT_ID` (variable): the application's client id.
   - `AUTH_CLIENT_SECRET` (secret): the application's client secret.
   - `SESSION_SIGNING_KEY` (secret): a random 32-byte value the owner generates.
   - `AUTH_ALLOWLIST` (secret): the permitted emails, comma separated.
6. For local work, the owner puts the same names in `.dev.vars` (gitignored) and types the values.
