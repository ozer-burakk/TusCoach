-- Migration 002: Attempt log (the coach's memory)
-- Every question answered by every user is stored here.
-- Weak-spot detection and empirical difficulty are derived from this table.

CREATE TABLE IF NOT EXISTS attempts (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL,
  question_id  UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  chosen_key   TEXT NOT NULL,
  is_correct   BOOLEAN NOT NULL,
  time_ms      INTEGER,
  answered_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_attempts_user_id
  ON attempts (user_id);

CREATE INDEX IF NOT EXISTS idx_attempts_question_id
  ON attempts (question_id);

CREATE INDEX IF NOT EXISTS idx_attempts_user_answered
  ON attempts (user_id, answered_at DESC);

-- View: per-user weak-spot summary (subject-level correct rate)
-- Used by the M3 planner to reweight the study plan.
CREATE OR REPLACE VIEW user_subject_performance AS
SELECT
  a.user_id,
  q.test,
  q.subject,
  COUNT(*)                                        AS attempts_count,
  SUM(CASE WHEN a.is_correct THEN 1 ELSE 0 END)  AS correct_count,
  ROUND(
    AVG(CASE WHEN a.is_correct THEN 1.0 ELSE 0.0 END)::numeric,
    3
  )                                               AS correct_rate
FROM attempts a
JOIN questions q ON q.id = a.question_id
GROUP BY a.user_id, q.test, q.subject;
