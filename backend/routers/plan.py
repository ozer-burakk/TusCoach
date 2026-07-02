"""
Plan router — onboarding (Generate-for-me) and Builder modes (SPEC.md M4).

Two entry modes share one plan data model:
  - POST /plan/onboard  : 4-question onboarding → instant generated plan
  - GET  /plan/{user_id}: retrieve current plan
  - PUT  /plan/{user_id}: builder-mode adjustments (live-preview + save)
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

import store

router = APIRouter(prefix="/plan", tags=["plan"])

# ── TUS question counts per subject (SPEC.md section 7) ───────────────────────

TEMEL_SUBJECTS: dict[str, int] = {
    "biyokimya": 18,
    "mikrobiyoloji": 18,
    "patoloji": 18,
    "farmakoloji": 18,
    "anatomi": 13,
    "fizyoloji": 8,
    "histoloji": 7,
}

KLINIK_SUBJECTS: dict[str, int] = {
    "pediatri": 25,
    "dahiliye": 23,
    "cerrahi": 20,
    "kucuk_stajlar": 22,
    "kadin_dogum": 10,
}

SESSIONS_BY_SCHEDULE: dict[str, int] = {
    "study_only": 7,
    "student": 6,
    "full_time": 5,
    "shift": 4,
}

# ── Pydantic models ────────────────────────────────────────────────────────────


class OnboardingInput(BaseModel):
    user_id: str
    schedule: str       # student | shift | full_time | study_only
    hours_per_day: int  # 2 | 4 | 6 | 8 (represents 1-2h, 3-4h, 5-6h, 7+h buckets)
    style: str          # reading | questions | mixed
    preparedness: str   # starting | some | strong


class PlanOut(BaseModel):
    schedule: str
    hours_per_day: int
    style: str
    preparedness: str
    sessions_per_week: int
    temel_minutes: int
    klinik_minutes: int
    temel_subjects: dict[str, int]
    klinik_subjects: dict[str, int]


class PlanUpdate(BaseModel):
    temel_minutes: int
    klinik_minutes: int
    sessions_per_week: int


# ── Helpers ────────────────────────────────────────────────────────────────────


def _generate(inp: OnboardingInput) -> dict:
    sessions_per_week = SESSIONS_BY_SCHEDULE.get(inp.schedule, 5)
    minutes_per_day = inp.hours_per_day * 60
    # Temel and Klinik are each 100 questions — start 50/50 and let the adaptive
    # loop (SRS + weighted sampling) bias toward weak spots over time.
    temel_minutes = minutes_per_day // 2
    klinik_minutes = minutes_per_day - temel_minutes
    return {
        "schedule": inp.schedule,
        "hours_per_day": inp.hours_per_day,
        "style": inp.style,
        "preparedness": inp.preparedness,
        "sessions_per_week": sessions_per_week,
        "temel_minutes": temel_minutes,
        "klinik_minutes": klinik_minutes,
        "temel_subjects": TEMEL_SUBJECTS.copy(),
        "klinik_subjects": KLINIK_SUBJECTS.copy(),
    }


# ── Endpoints ──────────────────────────────────────────────────────────────────


@router.post("/onboard", response_model=PlanOut)
def onboard(inp: OnboardingInput) -> PlanOut:
    plan = _generate(inp)
    store.PLANS[inp.user_id] = plan
    return PlanOut(**plan)


@router.get("/{user_id}", response_model=PlanOut)
def get_plan(user_id: str) -> PlanOut:
    plan = store.PLANS.get(user_id)
    if plan is None:
        raise HTTPException(status_code=404, detail="No plan found — complete onboarding first")
    return PlanOut(**plan)


@router.put("/{user_id}", response_model=PlanOut)
def update_plan(user_id: str, body: PlanUpdate) -> PlanOut:
    plan = store.PLANS.get(user_id)
    if plan is None:
        raise HTTPException(status_code=404, detail="No plan found — complete onboarding first")
    plan.update(
        temel_minutes=body.temel_minutes,
        klinik_minutes=body.klinik_minutes,
        sessions_per_week=body.sessions_per_week,
    )
    store.PLANS[user_id] = plan
    return PlanOut(**plan)
