-- Slice 6: sign-in. Users, sessions (only the SHA-256 of the cookie token is stored), profiles, and the
-- short-lived sign-in attempts that carry state, nonce and the PKCE verifier (docs/plan/data.md).
CREATE TABLE users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL,
  provider      TEXT NOT NULL,
  provider_sub  TEXT NOT NULL,
  locale        TEXT NOT NULL DEFAULT 'en',
  created_at    INTEGER NOT NULL,
  UNIQUE (provider, provider_sub)
);

CREATE TABLE sessions (
  token_hash  TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions (user_id);

CREATE TABLE profiles (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  kind        TEXT NOT NULL CHECK (kind IN ('adult', 'child')),
  name        TEXT NOT NULL DEFAULT '',
  birth_year  INTEGER,
  locale      TEXT NOT NULL DEFAULT 'en',
  created_at  INTEGER NOT NULL
);
CREATE INDEX profiles_user ON profiles (user_id);

CREATE TABLE auth_attempts (
  state_hash  TEXT PRIMARY KEY,
  nonce       TEXT NOT NULL,
  verifier    TEXT NOT NULL,
  expires_at  INTEGER NOT NULL
);

UPDATE app_meta SET value = '2' WHERE key = 'schema';
