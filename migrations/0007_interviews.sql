-- Slice 10: the interview (docs/plan/interviewing.md). An interview belongs to a profile; its turns are the AI's
-- questions and the person's answers. "Leave that out" deletes a turn row (and its recording, once recordings
-- exist: media_id). ai_usage counts model calls per person and for everyone, per month, for the allowance and
-- the global budget cap. The slice file named this 0005; 0005 and 0006 were taken, so it is 0007.
CREATE TABLE interviews (
  id            TEXT PRIMARY KEY,
  profile_id    TEXT NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  language      TEXT NOT NULL DEFAULT 'en',
  level         TEXT NOT NULL DEFAULT 'lead' CHECK (level IN ('gentle', 'lead', 'deep')),
  trigger_kind  TEXT NOT NULL DEFAULT 'none' CHECK (trigger_kind IN ('none', 'photo', 'year', 'place', 'object', 'song')),
  trigger_text  TEXT NOT NULL DEFAULT '',
  status        TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done', 'stopped')),
  followups     INTEGER NOT NULL DEFAULT 0,
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);
CREATE INDEX interviews_profile ON interviews (profile_id);

CREATE TABLE turns (
  id            TEXT PRIMARY KEY,
  interview_id  TEXT NOT NULL REFERENCES interviews (id) ON DELETE CASCADE,
  n             INTEGER NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('ai', 'person')),
  kind          TEXT NOT NULL DEFAULT 'text' CHECK (kind IN ('text', 'painful', 'fallback')),
  text          TEXT NOT NULL,
  media_id      TEXT,
  created_at    INTEGER NOT NULL
);
CREATE INDEX turns_interview ON turns (interview_id, n);

CREATE TABLE ai_usage (
  scope   TEXT NOT NULL,
  period  TEXT NOT NULL,
  calls   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (scope, period)
);

UPDATE app_meta SET value = '7' WHERE key = 'schema';
