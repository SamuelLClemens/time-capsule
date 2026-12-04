-- Slice 7: collections, entries and entry versions (docs/plan/data.md, docs/plan/editing.md).
-- entries.profile_id has no NOT NULL: slice 21 stores a person without an account in person_id instead, and
-- the API requires profile_id until then, so no table rebuild is needed later.
CREATE TABLE collections (
  id          TEXT PRIMARY KEY,
  profile_id  TEXT NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  type        TEXT NOT NULL CHECK (type IN ('life_story', 'trip', 'journal', 'birth_journey', 'custom')),
  title       TEXT NOT NULL,
  created_at  INTEGER NOT NULL
);
CREATE INDEX collections_profile ON collections (profile_id);
-- One default "My story" per profile; two devices that ask at once cannot create two.
CREATE UNIQUE INDEX collections_default ON collections (profile_id) WHERE type = 'life_story';

CREATE TABLE entries (
  id             TEXT PRIMARY KEY,
  profile_id     TEXT REFERENCES profiles (id) ON DELETE CASCADE,
  person_id      TEXT,
  collection_id  TEXT NOT NULL REFERENCES collections (id) ON DELETE CASCADE,
  kind           TEXT NOT NULL DEFAULT 'written' CHECK (kind IN ('written', 'spoken', 'interview', 'photo')),
  occurred_at    TEXT NOT NULL,
  text           TEXT NOT NULL,
  language       TEXT NOT NULL DEFAULT 'en',
  lat            REAL,
  lng            REAL,
  place          TEXT,
  deleted_at     INTEGER,
  created_at     INTEGER NOT NULL,
  updated_at     INTEGER NOT NULL
);
CREATE INDEX entries_timeline ON entries (profile_id, deleted_at, occurred_at DESC, created_at DESC);
CREATE INDEX entries_collection ON entries (collection_id);

CREATE TABLE entry_versions (
  id          TEXT PRIMARY KEY,
  entry_id    TEXT NOT NULL REFERENCES entries (id) ON DELETE CASCADE,
  n           INTEGER NOT NULL,
  text        TEXT NOT NULL,
  made_by     TEXT NOT NULL CHECK (made_by IN ('person', 'ai_draft', 'ai_change', 'suggestion', 'restore')),
  saved_by    TEXT,
  created_at  INTEGER NOT NULL,
  UNIQUE (entry_id, n)
);

UPDATE app_meta SET value = '3' WHERE key = 'schema';
