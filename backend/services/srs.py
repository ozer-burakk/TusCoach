"""
SM-2-style spaced repetition scheduler (SPEC.md section 3: "keep it simple").

A question only enters SRS tracking the first time it's missed (matching the
srs_state migration comment: "created on first wrong answer"). Once tracked,
correct answers push the interval out further; wrong answers reset it.
"""

from datetime import date, timedelta
from typing import Any, Optional

MIN_EASE_FACTOR = 1.3
DEFAULT_EASE_FACTOR = 2.5


def review(state: Optional[dict[str, Any]], is_correct: bool) -> dict[str, Any]:
    """Compute the next srs_state row after an attempt on a tracked question."""
    ease_factor = state["ease_factor"] if state else DEFAULT_EASE_FACTOR
    interval_days = state["interval_days"] if state else 0

    if is_correct:
        if interval_days == 0:
            new_interval = 1
        elif interval_days == 1:
            new_interval = 6
        else:
            new_interval = round(interval_days * ease_factor)
        new_ease = ease_factor + 0.1
        days_until_review = new_interval
    else:
        new_interval = 0
        new_ease = max(MIN_EASE_FACTOR, ease_factor - 0.2)
        days_until_review = 1

    return {
        "ease_factor": round(new_ease, 2),
        "interval_days": new_interval,
        "next_review": (date.today() + timedelta(days=days_until_review)).isoformat(),
    }


def is_due(state: dict[str, Any]) -> bool:
    return date.fromisoformat(state["next_review"]) <= date.today()
