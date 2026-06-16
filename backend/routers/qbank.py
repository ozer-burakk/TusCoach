"""
QBank router — serves questions and records attempts.

Data source: seed_questions.json (in-memory for M2).
When Supabase is wired (M1 completion), replace the in-memory
store with supabase-py calls using SUPABASE_URL / SUPABASE_ANON_KEY.
"""

import json
import random
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

router = APIRouter()

# ── Seed data (in-memory until Supabase is wired) ─────────────────────────────

_SEED_PATH = Path(__file__).parent.parent / "seed_questions.json"

def _load_seed() -> list[dict[str, Any]]:
    with open(_SEED_PATH, encoding="utf-8") as f:
        return json.load(f)

_QUESTIONS: list[dict[str, Any]] = _load_seed()
_BY_ID: dict[str, dict[str, Any]] = {q["id"]: q for q in _QUESTIONS}

# In-memory attempt log (resets on server restart; replaced by Supabase in M1+)
_ATTEMPTS: list[dict[str, Any]] = []

# ── Daily session queue ────────────────────────────────────────────────────────

SESSION_SIZE = 10  # questions per session

@router.get("/questions/today")
def get_today_questions() -> dict[str, list[str]]:
    """Return a shuffled subset of approved question IDs for today's session."""
    approved = [q["id"] for q in _QUESTIONS if q.get("status") == "approved"]
    sample = random.sample(approved, min(SESSION_SIZE, len(approved)))
    return {"question_ids": sample}


# ── Single question (no answer exposed) ───────────────────────────────────────

class QuestionOut(BaseModel):
    id: str
    test: str
    subject: str
    subtopic: str
    stem: str
    options: list[dict[str, str]]


@router.get("/questions/{question_id}", response_model=QuestionOut)
def get_question(question_id: str) -> QuestionOut:
    q = _BY_ID.get(question_id)
    if not q:
        raise HTTPException(status_code=404, detail="Question not found")
    return QuestionOut(
        id=q["id"],
        test=q["test"],
        subject=q["subject"],
        subtopic=q["subtopic"],
        stem=q["stem"],
        options=q["options"],
    )


# ── Record attempt ─────────────────────────────────────────────────────────────

class AttemptIn(BaseModel):
    user_id: str
    question_id: str
    chosen_key: str


class AttemptResult(BaseModel):
    is_correct: bool
    correct_key: str
    explanation: str


@router.post("/attempts", response_model=AttemptResult)
def record_attempt(body: AttemptIn) -> AttemptResult:
    q = _BY_ID.get(body.question_id)
    if not q:
        raise HTTPException(status_code=404, detail="Question not found")

    is_correct = body.chosen_key == q["correct_key"]

    _ATTEMPTS.append(
        {
            "id": str(uuid.uuid4()),
            "user_id": body.user_id,
            "question_id": body.question_id,
            "chosen_key": body.chosen_key,
            "is_correct": is_correct,
            "answered_at": datetime.now(timezone.utc).isoformat(),
        }
    )

    return AttemptResult(
        is_correct=is_correct,
        correct_key=q["correct_key"],
        explanation=q["explanation"],
    )
