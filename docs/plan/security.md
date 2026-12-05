# Security and privacy baseline

- No secrets, tokens, keys or personal data in the repo, the page, logs, commits or chat. The secrets
  guard scans every non-ignored file before each commit and in CI.
- HttpOnly, Secure, SameSite=Lax session cookie; session tokens stored hashed; Origin check on writes.
- A strict CSP in `site/_headers` (`default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`),
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, a Permissions-Policy that allows
  only the microphone, camera and geolocation the app uses, and HSTS.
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
