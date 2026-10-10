# Slice 6: Sign-in and profiles

Issue: [#13](https://github.com/SamuelLClemens/time-capsule/issues/13).

Read also: `docs/plan/architecture.md`, `docs/plan/data.md`, `docs/plan/security.md`, `docs/plan/legal.md`.

- **Goal:** people sign in without passwords and see only their own data.
- **Files:** `functions/api/auth/[[path]].js`, `functions/_lib/session.js`, `functions/_lib/auth.js`,
  `functions/api/me.js`, `functions/_lib/access.js` (`canAccess`, the one access check every endpoint calls),
  `migrations/0002_sessions.sql`, `site/js/screens/signin.js`, `scripts/test_api.py`, and a static security
  scan of `functions/` in CI (tool chosen by a source-linked comparison).
- **Decision:** the provider, by a source-linked comparison (free tier, email code, Google, Apple, hosted
  page, data region, accessibility of the hosted page).
- **You do:** create the provider account and store its secret in Cloudflare.
- **Done when:** you sign in with an email code on a phone and on desktop; a non-allowlisted email is
  refused; `/api/me` is 401 when signed out; user A gets 404 for user B's profile; every endpoint goes through `canAccess`.
- **Verify:** `test_api.py` output; CDP screenshots; axe.
