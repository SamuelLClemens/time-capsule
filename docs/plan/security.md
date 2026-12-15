# Security and privacy baseline

- No secrets, tokens, keys or personal data in the repo, the page, logs, commits or chat. The secrets
  guard scans every non-ignored file before each commit and in CI.
- HttpOnly, Secure, SameSite=Lax session cookie; session tokens stored hashed; Origin check on writes.
- A strict CSP in `site/_headers` (`default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`),
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, a Permissions-Policy that allows
  only the microphone, camera and geolocation the app uses, and HSTS (`max-age=15552000; includeSubDomains`, no preload, owner decision 2026-12-14, B4-HSTS; in `site/_headers` and `functions/api/_middleware.js`).
  Since 2026-12-05 (scores slice) also `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy: same-origin` and
  `Cross-Origin-Resource-Policy: same-origin`, a real `site/robots.txt` (allow all, so crawlers can read the
  `noindex` header) and a meta description that repeats the manifest's line. Lighthouse SEO stays low on purpose
  until launch: `noindex` is the owner's choice (slice 25 removes it).
- Authorization tests (user A against user B, a parent against another parent's children, an answer link
  against another person's data) grow with every slice that adds an endpoint.
- No personal data in logs. The local test sign-in bypass works only on localhost with a flag in `.dev.vars`.
- Answer links (slice 22): a random token of at least 128 bits, stored hashed, for one person in one circle.
  It expires, the sender or a keeper can revoke it at once, and requests through it are rate limited. Its
  endpoints call `requireAnswerLink()` instead of `requireUser()` and reach only that person's own
  interviews and stories. The token never appears in logs; `Referrer-Policy: no-referrer` and the `'self'`
  CSP keep it from leaking to other sites.
- Off the record and delete remove the D1 row and the R2 object at once. How long backups keep them is part
  of the deletion duties on the legal list.
- The AI's questions to confirm compare a story only with stories that `canAccess` lets the person read.

## Sign-in rate limit (B4-P5)
- `functions/_lib/ratelimit.js` counts calls to `/api/auth/login`, `callback` and `logout` per client in the D1 table
  `rate_limits` (migration 0004; no new binding). Limit: 10 calls per 60 seconds; the 11th answers 429 with `Retry-After`.
- Privacy: the key is the SHA-256 of the route group and the `CF-Connecting-IP` value. The address is never stored or
  logged; rows older than two windows are deleted when a new window opens. The hash is unsalted (the secret may be read
  only in `_lib/auth.js`), so treat a row as short-lived, not anonymous.
- Fails open: with no database or no table the limiter lets the call through, so a missing migration locks nobody out.
  It protects only after the owner applies migration 0004 to production.
- `test-login` (localhost only) is not counted. `RATE_LIMIT_WINDOW_SECONDS` exists for the test (3 s) and is unset in Cloudflare.
- Not a replacement for the dashboard rule (desk item AU3): that one stops floods before the Function runs.

## Export and delete (B4-P8)
- `POST /api/account/export` returns one zip (README, `account.json`, `stories.txt`, media) of the caller's data. It
  takes no id: the profiles come from `accessibleProfiles`, each passes `canAccess`, and every query is also scoped
  by `profiles.user_id` (one joined query per table, because D1 limits queries per call). Sessions and counters are
  not included. Media over 40 MiB in total is listed, not copied.
- `POST /api/account/delete` (body must be `{"confirm":"delete"}`) removes the R2 objects under `p/<profileId>/` of
  the caller's own profiles, then one D1 batch: versions, entries, collections, profiles, sessions, user. Explicit
  deletes, not cascade. A failure in R2 leaves the rows, so the call can be repeated. Both limited like the sign-in.
- `POST /api/entries/:id/purge` erases one story and its versions at once ("delete for good"). Off the record for an
  interview answer and its recording (plan: `interviewing.md`) needs the interview tables; it will reuse this and
  the R2 prefix delete.
- Not erased by these: the sign-in provider's own account, and any recovery copy the database provider keeps. The
  app tells the person so and promises no period; the privacy draft (`privacy-draft.md`) has the open question.
- Tests: `scripts/test_api.py` (`account_tests`) and `scripts/test_account_r2.mjs`.
