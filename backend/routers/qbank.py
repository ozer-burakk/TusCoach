"""
QBank router — serves questions and records attempts.

Data source: store.py (in-memory for now; will move to Supabase once
SUPABASE_URL/SUPABASE_ANON_KEY are configured).
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

import store
from services import planner, srs

router = APIRouter()

SESSION_SIZE = 10  # questions per session
SRS_SLOTS = 4  # of SESSION_SIZE, slots reserved for due SRS reviews


@router.get("/questions/today")
def get_today_questions(user_id: str = store.PLACEHOLDER_USER_ID) -> dict[str, list[str]]:
    """Today's queue: SRS-due reviews first, then new questions weighted
    toward the user's weak subtopics (uniform random for a user with no
    attempt history yet)."""
    approved = store.approved_questions()

    due_ids = [
        question_id
        for (uid, question_id), state in store.SRS_STATE.items()
        if uid == user_id and srs.is_due(state)
    ][:SRS_SLOTS]

    pool = [q for q in approved if q["id"] not in due_ids]
    attempts = store.user_attempts(user_id)
    stats = planner.subtopic_stats(attempts, store.QUESTIONS_BY_ID)
    new_ids = planner.weighted_sample(pool, stats, SESSION_SIZE - len(due_ids))

    return {"question_ids": due_ids + new_ids}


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
    q = store.QUESTIONS_BY_ID.get(question_id)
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
    q = store.QUESTIONS_BY_ID.get(body.question_id)
    if not q:
        raise HTTPException(status_code=404, detail="Question not found")

    is_correct = body.chosen_key == q["correct_key"]
    store.record_attempt(body.user_id, body.question_id, body.chosen_key, is_correct)

    # SRS only tracks a question once it's been missed at least once.
    key = (body.user_id, body.question_id)
    existing_srs = store.SRS_STATE.get(key)
    if not is_correct or existing_srs is not None:
        store.SRS_STATE[key] = srs.review(existing_srs, is_correct)

    return AttemptResult(
        is_correct=is_correct,
        correct_key=q["correct_key"],
        explanation=q["explanation"],
    )
