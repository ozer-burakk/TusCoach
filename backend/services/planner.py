"""
Weak-spot detection and today's-queue reweighting (SPEC.md section 7, M3
slice). The full three-layer plan engine (onboarding / generator / adaptive
loop) is M4 scope — this module only provides the adaptive reweighting that
feeds /questions/today and the mastery view in /progress/mastery.
"""

import random
from collections import defaultdict
from typing import Any


def _group_stats(
    attempts: list[dict[str, Any]],
    questions_by_id: dict[str, dict[str, Any]],
    key: str,
) -> dict[str, dict[str, Any]]:
    stats: dict[str, dict[str, Any]] = defaultdict(lambda: {"attempts": 0, "correct": 0})
    for a in attempts:
        q = questions_by_id.get(a["question_id"])
        if not q:
            continue
        s = stats[q[key]]
        s["attempts"] += 1
        s["correct"] += 1 if a["is_correct"] else 0
    for s in stats.values():
        s["rate"] = s["correct"] / s["attempts"] if s["attempts"] else None
    return dict(stats)


def subtopic_stats(
    attempts: list[dict[str, Any]], questions_by_id: dict[str, dict[str, Any]]
) -> dict[str, dict[str, Any]]:
    """Group attempts by subtopic: {subtopic: {attempts, correct, rate}}."""
    return _group_stats(attempts, questions_by_id, "subtopic")


def subject_stats(
    attempts: list[dict[str, Any]], questions_by_id: dict[str, dict[str, Any]]
) -> dict[str, dict[str, Any]]:
    """Group attempts by subject, for the mastery view."""
    return _group_stats(attempts, questions_by_id, "subject")


def weighted_sample(
    pool: list[dict[str, Any]], stats_by_subtopic: dict[str, dict[str, Any]], k: int
) -> list[str]:
    """Pick k question ids from pool, weighted toward weak subtopics.

    Subtopics with no attempt history get neutral weight so the queue still
    covers the full subject distribution; subtopics with a low correct rate
    get boosted weight so wrong answers visibly change tomorrow's plan.
    """
    if not pool or k <= 0:
        return []
    k = min(k, len(pool))

    remaining_pool = list(pool)
    remaining_weights = []
    for q in remaining_pool:
        stat = stats_by_subtopic.get(q["subtopic"])
        if stat is None or stat["attempts"] == 0:
            weight = 1.0
        else:
            # rate 0.0 (always wrong) -> weight 3.0; rate 1.0 (always right) -> weight 0.3
            weight = 3.0 - 2.7 * stat["rate"]
        remaining_weights.append(max(weight, 0.1))

    chosen: list[str] = []
    for _ in range(k):
        total = sum(remaining_weights)
        r = random.uniform(0, total)
        upto = 0.0
        for i, w in enumerate(remaining_weights):
            upto += w
            if upto >= r:
                chosen.append(remaining_pool[i]["id"])
                remaining_pool.pop(i)
                remaining_weights.pop(i)
                break
    return chosen
