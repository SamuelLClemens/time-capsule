# Security and privacy baseline

- No secrets, tokens, keys or personal data in the repo, the page, logs, commits or chat. The secrets
  guard scans every non-ignored file before each commit and in CI.
- HttpOnly, Secure, SameSite=Lax session cookie; session tokens stored hashed; Origin check on writes.
- A strict CSP in `site/_headers` (`default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`),
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, a Permissions-Policy that allows
  only the microphone, camera and geolocation the app uses, and HSTS.
- Authorization tests (user A against user B, a parent against another parent's children) grow with every
  slice that adds an endpoint.
- No personal data in logs. The local test sign-in bypass works only on localhost with a flag in `.dev.vars`.
