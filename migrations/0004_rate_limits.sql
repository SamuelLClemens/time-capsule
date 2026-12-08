-- B4-P5: a per-client call counter for the sign-in endpoints. The key is a SHA-256 of the route group and the
-- client address (never the address itself); a row lives only as long as its window needs it and is deleted soon after.
CREATE TABLE rate_limits (
  key           TEXT PRIMARY KEY,
  window_start  INTEGER NOT NULL,
  count         INTEGER NOT NULL
);
CREATE INDEX rate_limits_window ON rate_limits (window_start);

UPDATE app_meta SET value = '4' WHERE key = 'schema';
