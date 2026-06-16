-- Migration 001: Question bank
-- Run against your Supabase project via the SQL editor or supabase db push.

CREATE TABLE IF NOT EXISTS questions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  test            TEXT NOT NULL CHECK (test IN ('temel', 'klinik')),
  subject         TEXT NOT NULL,
  subtopic        TEXT NOT NULL,
  stem            TEXT NOT NULL,
  options         JSONB NOT NULL,       -- [{key:'A', text:'...'}, ...]
  correct_key     TEXT NOT NULL,        -- 'A'..'E'
  explanation     TEXT NOT NULL,
  source_citation TEXT,
  predicted_diff  REAL,                 -- model estimate at generation, 0..1
  empirical_diff  REAL,                 -- share answered correctly; overrides predicted_diff post-launch
  status          TEXT NOT NULL DEFAULT 'draft'
                    CHECK (status IN ('draft', 'approved', 'retired')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_questions_test_subject
  ON questions (test, subject);

CREATE INDEX IF NOT EXISTS idx_questions_status
  ON questions (status);
