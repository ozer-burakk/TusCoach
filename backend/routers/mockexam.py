"""
Mock exam router — SPEC.md M5.

Two separately-scored tests of 100 questions each, 135 minutes per test
(Temel Tıp Bilimleri and Klinik Tıp Bilimleri). Uses however many
approved questions are available (up to 100 per track).

Endpoints:
  POST /mock/sessions               — start a session
  POST /mock/sessions/{id}/submit   — score and return results
"""

import random
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

import store

router = APIRouter(prefix="/mock", tags=["mock"])

EXAM_DURATION_SECONDS = 135 * 60  # 8 100 s per ÖSYM rules
MAX_QUESTIONS = 100

# ── Pydantic models ────────────────────────────────────────────────────────────


class StartExam(BaseModel):
    user_id: str
    test: str  # "temel" | "klinik"


class SessionOut(BaseModel):
    session_id: str
    test: str
    question_ids: list[str]
    duration_seconds: int


class SubmitExam(BaseModel):
    answers: dict[str, str]  # question_id → chosen_key (omit unanswered)


class SubjectResult(BaseModel):
    correct: int
    total: int


class ExamResult(BaseModel):
    session_id: str
    test: str
    correct: int
    total: int
    score_pct: float
    by_subject: dict[str, SubjectResult]


# ── Endpoints ──────────────────────────────────────────────────────────────────


@router.post("/sessions", response_model=SessionOut)
def start_exam(body: StartExam) -> SessionOut:
    pool = [q for q in store.approved_questions() if q["test"] == body.test]
    if not pool:
        raise HTTPException(
            status_code=422,
            detail=f"No approved questions for test '{body.test}'",
        )

    count = min(len(pool), MAX_QUESTIONS)
    chosen = random.sample(pool, count)
    question_ids = [q["id"] for q in chosen]

    session_id = str(uuid.uuid4())
    store.MOCK_SESSIONS[session_id] = {
        "session_id": session_id,
        "user_id": body.user_id,
        "test": body.test,
        "question_ids": question_ids,
        "started_at": datetime.now(timezone.utc).isoformat(),
        "submitted": False,
        "result": None,
    }
    return SessionOut(
        session_id=session_id,
        test=body.test,
        question_ids=question_ids,
        duration_seconds=EXAM_DURATION_SECONDS,
    )


@router.post("/sessions/{session_id}/submit", response_model=ExamResult)
def submit_exam(session_id: str, body: SubmitExam) -> ExamResult:
    session = store.MOCK_SESSIONS.get(session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")

    # Idempotent — return cached result on double-submit
    if session["submitted"] and session["result"]:
        r = session["result"]
        return ExamResult(
            **{k: v for k, v in r.items() if k != "by_subject"},
            by_subject={k: SubjectResult(**v) for k, v in r["by_subject"].items()},
        )

    by_subject: dict[str, dict[str, int]] = {}
    correct_total = 0

    for qid in session["question_ids"]:
        q = store.QUESTIONS_BY_ID.get(qid)
        if q is None:
            continue
        subject = q["subject"]
        if subject not in by_subject:
            by_subject[subject] = {"correct": 0, "total": 0}
        by_subject[subject]["total"] += 1
        if body.answers.get(qid) == q["correct_key"]:
            by_subject[subject]["correct"] += 1
            correct_total += 1

    total = len(session["question_ids"])
    score_pct = round(correct_total / total * 100, 1) if total else 0.0

    result_dict = {
        "session_id": session_id,
        "test": session["test"],
        "correct": correct_total,
        "total": total,
        "score_pct": score_pct,
        "by_subject": by_subject,
    }
    session["submitted"] = True
    session["result"] = result_dict

    return ExamResult(
        session_id=session_id,
        test=session["test"],
        correct=correct_total,
        total=total,
        score_pct=score_pct,
        by_subject={k: SubjectResult(**v) for k, v in by_subject.items()},
    )
