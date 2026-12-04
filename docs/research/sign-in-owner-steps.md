# Slice 6: what the code does and the owner steps for Auth0

Code is on `feat/sign-in`. It speaks plain OpenID Connect, so Auth0 (EU tenant) and the fallback Kinde (Dublin)
need the same values and no code change. Provider choice and sources: `research/auth-providers.md`.

## How sign-in works (for review)
- Sign in is a link to `/api/auth/login`. The Function stores a one-time attempt (state, nonce, PKCE verifier) in D1
  and sends the person to the provider's hosted page. The page uses a link, not a form, because the CSP says
  `form-action 'self'`.
- `/api/auth/callback` consumes the attempt once, exchanges the code, and checks the ID token: RS256 signature
  from the provider's keys, issuer, audience, expiry, nonce, and `email_verified` true.
- The email must be on `AUTH_ALLOWLIST` (trimmed, lowercase). An empty list refuses everyone.
- Then a random 256-bit token goes into an HttpOnly, SameSite=Lax cookie (`__Host-session` over HTTPS); only its
  SHA-256 is stored. Sessions last 30 days. `POST /api/auth/logout` ends one.
- `SESSION_SIGNING_KEY` from the earlier plan is not needed: attempt state lives in D1, so there is one secret less.
- `canAccess` (`functions/_lib/access.js`) is the single access check. Another person's profile and a missing one both
  answer 404. `scripts/guards/api_access.py` fails the build if an endpoint skips it (see "Security scan").

## Security scan (tool decision)
A project guard, `scripts/guards/api_access.py`, runs inside `python3 scripts/check.py` in CI. It fails on: an endpoint
without `requireUser()` or the access import, SQL outside `functions/_lib/`, SQL built from variables, a write
handler without `checkOrigin()`, any `console.*`, `Math.random`, `eval`, and the client secret read outside `auth.js`.
It checks itself with a failing fixture first. Why custom: the repository allows only GitHub-owned actions, and the
rules here are about this project's own access pattern, which a generic scanner does not know. NOT compared: CodeQL
(its licence terms for private repositories were not read) and ESLint security plugins. That comparison is a follow-up
if the owner wants a general scanner on top.

## Tests
- `python3 scripts/test_api.py`: starts a local Pages server on a scratch database and runs 28 checks (signed-out 401 on
  every endpoint found in `functions/api/`, allowlist refusal, A gets 404 for B's profile for read and write, Origin
  check, logout). Its sign-in is a localhost-only bypass behind `DEV_TEST_SIGNIN=1`, never set in Cloudflare.
- `scripts/test_oidc.mjs`: 17 checks of the token logic against a fake provider.
- NOT tested until the tenant exists: a real Auth0 round trip, the email code on a phone, Google, Apple, and axe on the
  hosted page.

## Owner steps (one at a time; you type every value, nobody else sees it)
Step 1. Create the tenant. Open https://auth0.com/signup, sign up, and when asked for the region choose **EU**. The
region cannot be changed later. Tell Claude only "done".

Step 2. Create the application. In the Auth0 dashboard open Applications, Applications, Create Application.

| Field | Value |
|---|---|
| Name | be4now |
| Type | Regular Web Applications |

Step 3. On the application's Settings tab, fill these fields. Use your real site address (the `pages.dev` address from
the Cloudflare project, later the be4now domain) in place of `SITE`.

| Field | Value |
|---|---|
| Allowed Callback URLs | `https://SITE/api/auth/callback` (one line per address you will sign in on) |
| Allowed Logout URLs | `https://SITE/` |
| Allowed Web Origins | `https://SITE` |

Preview deployments get their own address per branch. Each one you want to sign in on needs its own callback line.
Whether Auth0 accepts a wildcard here is NOT verified; prefer exact lines. Save changes.

Step 4. Turn on the email code. Authentication, Passwordless, Email: switch on, and enable it for the be4now
application. Email sending needs your own sender (Branding, Email Provider); Auth0's default sender is for testing
only. See `research/email-providers.md` for the sender decision.

Step 5. Turn on Google (Authentication, Social, Google) for be4now. Apple needs your own Apple Developer account and
is a later step; the app works without it.

Step 6. Make the sign-in page accessible: Branding, Universal Login, and choose the new experience. Set the language
list to the launch languages. Claude will run axe on the real page afterwards.

Step 7. In Cloudflare, open Workers and Pages, the `time-capsule` project, Settings, Variables and Secrets. Add these
for **Production and again for Preview** (they are separate lists). Copy values from Auth0, Settings tab.

| Name | Type | Value comes from |
|---|---|---|
| `AUTH_ISSUER` | Variable | `https://` plus the Auth0 Domain field, for example `https://your-tenant.eu.auth0.com` |
| `AUTH_CLIENT_ID` | Variable | Auth0 Client ID |
| `AUTH_CLIENT_SECRET` | Secret | Auth0 Client Secret |
| `AUTH_ALLOWLIST` | Secret | emails allowed to sign in, comma separated, typed by you |

Do not set `DEV_TEST_SIGNIN` anywhere in Cloudflare.

Step 8. Apply the migration to the real database. Claude does not do this without your yes; the command is
`wrangler d1 migrations apply be4now --remote`.

Step 9. Check: open `https://SITE/#signin`, press Sign in, finish with an email code on your phone, then on a desktop.
Then try an address that is not on the list; the page must say it is not on the list.

For local work put the same names in `.dev.vars` (gitignored) and type the values; the file `.dev.vars.example`
lists the names.
