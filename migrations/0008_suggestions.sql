-- Slice 11: story writer and editing (docs/plan/editing.md). The slice file named this 0006; 0006 and 0007 were taken.
-- suggestions: the points the AI asks the person to confirm, one at a time, about one story. Nothing here changes a
-- story: an answer the person taps makes a new version (entry_versions.made_by 'suggestion', already allowed).
-- cites: ids of the OTHER stories the question mentions, checked again on every read, so a question never names a story
-- the person can no longer read. choices: JSON list of { label, find, with } (find and with are empty for "as written").
-- interviews.summary: a short note saved after an interview, which the person can read and delete. NULL = none yet,
-- empty string = the person deleted it (never made again, never sent to the model).
CREATE TABLE suggestions (
  id          TEXT PRIMARY KEY,
  entry_id    TEXT NOT NULL REFERENCES entries (id) ON DELETE CASCADE,
  kind        TEXT NOT NULL CHECK (kind IN ('date', 'name', 'detail')),
  question    TEXT NOT NULL,
  choices     TEXT NOT NULL DEFAULT '[]',
  cites       TEXT NOT NULL DEFAULT '[]',
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'yes', 'skipped')),
  created_at  INTEGER NOT NULL
);
CREATE INDEX suggestions_entry ON suggestions (entry_id, status);

ALTER TABLE interviews ADD COLUMN summary TEXT;

UPDATE app_meta SET value = '8' WHERE key = 'schema';
