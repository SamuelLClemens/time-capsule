-- B4-PURGE: a record of each story erased for good by the 30-day job. It holds only the story id and the day it was
-- erased (never any words), so a restore from a safety copy can erase the same stories again.
CREATE TABLE purge_log (
  entry_id   TEXT PRIMARY KEY,
  purged_at  INTEGER NOT NULL
);

UPDATE app_meta SET value = '5' WHERE key = 'schema';
