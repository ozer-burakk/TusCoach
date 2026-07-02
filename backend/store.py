"""
Shared in-memory data store standing in for Supabase until SUPABASE_URL /
SUPABASE_ANON_KEY are configured. Centralized here so qbank.py and
progress.py operate on one source of truth instead of duplicating state.
"""

import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

_SEED_PATH = Path(__file__).parent / "seed_questions.json"


def _load_seed() -> list[dict[str, Any]]:
    with open(_SEED_PATH, encoding="utf-8") as f:
        return json.load(f)


PLACEHOLDER_USER_ID = "00000000-0000-0000-0000-000000000001"

QUESTIONS: list[dict[str, Any]] = _load_seed()
QUESTIONS_BY_ID: dict[str, dict[str, Any]] = {q["id"]: q for q in QUESTIONS}

# Attempt log = the coach's memory (resets on server restart until Supabase is wired)
ATTEMPTS: list[dict[str, Any]] = []

# SRS state per (user_id, question_id); only created once a question is missed
SRS_STATE: dict[tuple[str, str], dict[str, Any]] = {}


def approved_questions() -> list[dict[str, Any]]:
    return [q for q in QUESTIONS if q.get("status") == "approved"]


def record_attempt(
    user_id: str, question_id: str, chosen_key: str, is_correct: bool
) -> dict[str, Any]:
    attempt = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "question_id": question_id,
        "chosen_key": chosen_key,
        "is_correct": is_correct,
        "answered_at": datetime.now(timezone.utc).isoformat(),
    }
    ATTEMPTS.append(attempt)
    return attempt


def user_attempts(user_id: str) -> list[dict[str, Any]]:
    return [a for a in ATTEMPTS if a["user_id"] == user_id]


# User study plans: user_id → plan dict (persists until server restart)
PLANS: dict[str, dict[str, Any]] = {}

# Mock exam sessions: session_id → session dict
MOCK_SESSIONS: dict[str, dict[str, Any]] = {}
