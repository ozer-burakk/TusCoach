-- Migration 003: Spaced repetition state (SM-2)
-- One row per (user, question) pair; created on first wrong answer.
-- next_review drives the daily queue in M3+.

CREATE TABLE IF NOT EXISTS srs_state (
  user_id        UUID NOT NULL,
  question_id    UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  ease_factor    REAL    NOT NULL DEFAULT 2.5,   -- SM-2 E-factor, min 1.3
  interval_days  INTEGER NOT NULL DEFAULT 0,     -- current interval in days
  next_review    DATE    NOT NULL DEFAULT current_date,
  PRIMARY KEY (user_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_srs_user_next_review
  ON srs_state (user_id, next_review);

-- Scheduled job (add in Supabase cron / pg_cron):
-- UPDATE questions SET empirical_diff = sub.rate
-- FROM (
--   SELECT question_id, AVG(CASE WHEN is_correct THEN 1.0 ELSE 0.0 END) AS rate
--   FROM attempts GROUP BY question_id
-- ) sub
-- WHERE questions.id = sub.question_id;
