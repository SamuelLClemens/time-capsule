-- Slice 5: the first migration. Tables arrive slice by slice (docs/plan/data.md).
CREATE TABLE app_meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
INSERT INTO app_meta (key, value) VALUES ('schema', '1');
