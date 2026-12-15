-- Slice 9: photos (docs/plan/data.md). One row per stored file; the file itself is a private R2 object under
-- p/<profileId>/photos/<id>.jpg. lat and lng stay empty unless the person chose to keep the place (opt-in).
-- person_id and duration_s are planned for later slices, so no table rebuild is needed then.
CREATE TABLE media (
  id          TEXT PRIMARY KEY,
  profile_id  TEXT NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  person_id   TEXT,
  entry_id    TEXT REFERENCES entries (id) ON DELETE CASCADE,
  kind        TEXT NOT NULL DEFAULT 'photo' CHECK (kind IN ('photo', 'audio')),
  r2_key      TEXT NOT NULL,
  bytes       INTEGER NOT NULL,
  width       INTEGER,
  height      INTEGER,
  duration_s  REAL,
  taken_at    TEXT,
  lat         REAL,
  lng         REAL,
  created_at  INTEGER NOT NULL
);
CREATE INDEX media_entry ON media (entry_id);
CREATE INDEX media_profile ON media (profile_id);

UPDATE app_meta SET value = '6' WHERE key = 'schema';
