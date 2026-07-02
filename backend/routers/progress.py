"""
Progress router — per-subject mastery bars (SPEC.md M3 slice).

Subject-level granularity keeps the UI quiet per SPEC.md section 9 ("quiet
progress bars, not gamified confetti"); subtopic-level weighting lives in
services/planner.py and feeds the adaptive queue instead.
"""

from typing import Optional

from fastapi import APIRouter
from pydantic import BaseModel

import store
from services import planner

router = APIRouter()


class SubjectMastery(BaseModel):
    test: str
    subject: str
    attempts: int
    correct: int
    rate: Optional[float]  # None when the user has no attempts yet


@router.get("/progress/mastery", response_model=list[SubjectMastery])
def get_mastery(user_id: str = store.PLACEHOLDER_USER_ID) -> list[SubjectMastery]:
    attempts = store.user_attempts(user_id)
    stats = planner.subject_stats(attempts, store.QUESTIONS_BY_ID)

    # Report every subject in the bank, even untouched ones, so the UI can
    # show "not started yet" rather than silently omitting a subject.
    all_subjects = {(q["test"], q["subject"]) for q in store.QUESTIONS}

    out = []
    for test, subject in sorted(all_subjects):
        s = stats.get(subject, {"attempts": 0, "correct": 0, "rate": None})
        out.append(
            SubjectMastery(
                test=test,
                subject=subject,
                attempts=s["attempts"],
                correct=s["correct"],
                rate=s["rate"],
            )
        )
    return out
