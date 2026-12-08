# Sessions and ids (B4-P15)

How a person stays signed in, how long, and what the API says about ids. Code: `functions/_lib/session.js`,
`functions/_lib/entries.js`. Tests: `scripts/test_session.mjs` (lifetime, rotation) and `scripts/test_api.py` (ids).

## Lifetime (set in code, not by the provider)
| Limit | Value | Meaning |
|---|---|---|
| Idle | 7 days | A session with no request for 7 days is over. A request moves the idle end forward (at most once an hour). |
| Absolute | 30 days | A session ends 30 days after sign-in, however busy. Neither activity nor rotation extends it. |

- The constants are `IDLE_SECONDS` and `ABSOLUTE_SECONDS` in `session.js`. The server alone decides: `getUser`
  accepts a row only when `expires_at` and `created_at + ABSOLUTE_SECONDS` are both in the future. The cookie
  carries `Max-Age` 30 days (the absolute limit) and is HttpOnly, SameSite=Lax, and `__Host-` plus Secure on HTTPS.
- The sign-in provider's own session (its default of about 30 days) does not extend ours. When ours ends, the
  next sign-in goes to the provider again, which may sign the person in without a prompt.
- No schema change: the idle end is the existing `expires_at` column, moved forward by activity; the absolute end
  is `created_at + 30 days`. Expired rows are deleted whenever a new session starts.

## Rotation
- Sign-in (`createSession`) makes a new server-side token and ends the session the request already carried, so a
  cookie that existed before sign-in never survives it and a planted token is never accepted. Other devices keep
  their own sessions.
- A change of privilege (a role, a permission or a helper granted or withdrawn) calls `rotateSession` in the same
  request and sends the new cookie back. The old token stops working at once; the sign-in time is kept, so the
  30-day limit still counts from the real sign-in. No endpoint changes privilege yet: B4-WRITER, B4-VAULT and
  B4-HELPERS must call it. Account delete removes the sessions with the user (cascade) and clears the cookie.

## Ids (F12)
- An id that belongs to someone else answers exactly like an id that does not exist: 404 with the same body, on
  `GET`, `PATCH`, `DELETE` of `/api/entries/:id` and `/api/profiles/:id`, and on `POST /api/entries` (id,
  profile and collection). The one 409 left tells only the owner that their own id names another of their profiles.
- Residual, stated plainly: `POST /api/entries` with a client-chosen id succeeds when the id is free and answers
  404 when it is someone else's. A caller could therefore probe whether a given id is taken. Ids are random values
  of 16 to 64 characters, so guessing one is not practical, and a probe never returns or changes the other
  person's data. Removing even this needs server-made ids or ids scoped per person (a later schema change).
