# TusCoach — Project consolidation & build spec

**Paste this whole document into Claude Code at the root of a fresh, empty repository.**
It is the single source of truth for the project. It consolidates every decision made
across prior design sessions so we never have to reconstruct context again. Save it in
the repo as `SPEC.md` and treat it as authoritative.

---

## 0. How to use this document (instructions to Claude Code)

You are scaffolding a new app from scratch based on this spec. Do the following, in order,
and stop after the "First tasks" milestone for review — do not build ahead into deferred scope.

1. Save this file as `SPEC.md`.
2. Create the repo structure in section 5.
3. Create the data model in section 6 as SQL migrations.
4. Build the "today" screen and a single study-session flow (section 10, milestone M2).
5. Stop and report what was built. Do not implement anything marked "Deferred".

---

## 1. Product thesis

TusCoach is a study **coach** for the Turkish medical specialty exam (TUS) — not a content
library. Large incumbents (e.g. TusData) already own video lectures and huge question banks;
we will not out-content them as a solo developer. Our defensible wedge is **personalization
and adaptation**: the app knows where this specific user is weak and tells them exactly what
to do next. Every feature must serve that wedge.

The core mechanic: **a wrong answer changes tomorrow's plan.** If we build nothing else well,
we build that.

---

## 2. The daily coaching loop (the whole v1)

```
Onboarding (once) → Today's plan → Study + QBank → Diagnose weak spots → Adapt the plan → (next day) → Today's plan ...
```

- Onboarding: 4 questions, infer the rest.
- Today's plan: a single screen that says exactly what to do this session. The user must
  never open the app and wonder what to do.
- Study + QBank: theory block, then questions.
- Diagnose weak spots: every wrong answer is auto-tagged to a subject/subtopic.
- Adapt: the plan reweights toward weak areas and schedules missed questions for review.

---

## 3. Scope for v1 (build) and non-goals (defer)

### Build now (Tier 1)
- QBank with questions tagged by subject + subtopic + difficulty.
- Wrong answers auto-flag weak areas (the attempt log is the coach's memory).
- Study plan that reweights toward weak areas.
- A "today" screen with one clear primary action.
- Spaced repetition on missed questions (SM-2 / Anki-style intervals — keep it simple).

### Deferred (do NOT build in v1)
- Own video lectures / large original content (incumbents' home turf; enormous work).
- Social / leaderboards / streaks.
- AI explanations of wrong answers via API (cheap to add later; a v2 delighter).
- Push notifications (add once the loop works).

Discipline note: this project's failure mode is re-designing instead of building. If a
feature is not on the daily loop in section 2, it does not go in v1.

---

## 4. Tech stack (already decided)

- Mobile: React Native + Expo + NativeWind (Tailwind for RN).
- iOS builds: EAS Build (cloud — compiles iOS from Windows).
- Backend: FastAPI + PostgreSQL. Use Supabase (managed Postgres + auth) to avoid
  hand-building auth and sync.
- LLM (content generation only, see section 8): frontier API (Claude / GPT-4o).
  Local models are NOT used for medical authoring — medium accuracy, weak on Turkish
  clinical context, judged too risky. Local models may be used only for embeddings,
  retrieval, dedup, and first-pass tagging.

---

## 5. Repo structure to create

```
tuscoach/
  SPEC.md                      <- this file
  /app                         <- React Native + Expo (NativeWind)
    /screens
      today.tsx                <- the "today" screen (primary)
      session.tsx              <- study + QBank session flow
      progress.tsx             <- mastery bars (M3)
    /components
    /lib
      api.ts                   <- backend client
      theme.ts                 <- design tokens (section 9)
  /backend                     <- FastAPI
    /migrations                <- SQL migrations (section 6)
    /routers
      plan.py                  <- study-plan engine (section 7)
      qbank.py                 <- serve questions, record attempts
      progress.py
    /services
      planner.py               <- the three-layer engine
      srs.py                   <- spaced repetition (SM-2)
  /content_pipeline            <- question generation (section 8), separate from the app
    generate.py
    verify.py
    tag.py
    review_gate.py             <- human approval queue (Telegram)
```

---

## 6. Data model (create as SQL migrations)

Three tables carry the whole coach. Get these right before any screen.

```sql
-- Question bank
CREATE TABLE questions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  test            TEXT NOT NULL,         -- 'temel' | 'klinik' (the two scored tracks)
  subject         TEXT NOT NULL,         -- e.g. 'biyokimya', 'pediatri'
  subtopic        TEXT NOT NULL,         -- e.g. 'pediatri.neonatology'
  stem            TEXT NOT NULL,         -- the question vignette
  options         JSONB NOT NULL,        -- [{key:'A', text:'...'}, ...]
  correct_key     TEXT NOT NULL,         -- 'A'..'E'
  explanation     TEXT NOT NULL,
  source_citation TEXT,                  -- guideline/textbook backing the correct answer
  predicted_diff  REAL,                  -- model estimate at generation, 0..1
  empirical_diff  REAL,                  -- share answered correctly; overrides predicted
  status          TEXT NOT NULL DEFAULT 'draft', -- draft|approved|retired
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Attempt log = the coach's memory
CREATE TABLE attempts (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL,
  question_id  UUID NOT NULL REFERENCES questions(id),
  chosen_key   TEXT NOT NULL,
  is_correct   BOOLEAN NOT NULL,
  time_ms      INTEGER,
  answered_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Spaced repetition state, per user per question
CREATE TABLE srs_state (
  user_id        UUID NOT NULL,
  question_id    UUID NOT NULL REFERENCES questions(id),
  ease_factor    REAL NOT NULL DEFAULT 2.5,
  interval_days  INTEGER NOT NULL DEFAULT 0,
  next_review    DATE NOT NULL DEFAULT current_date,
  PRIMARY KEY (user_id, question_id)
);
```

Weak-spot detection is a query over `attempts` grouped by `questions.subtopic`.
Empirical difficulty is a query updating `questions.empirical_diff` from `attempts`.

---

## 7. Study-plan engine (three layers, two modes)

Two entry modes share one engine and output the same plan data model.

- **Builder mode** — user configures their plan via controls, sees it update live.
- **Generate-for-me mode** — user answers 4 questions, gets a ready plan instantly.

Three layers:
1. **Onboarding** — collects: weekly schedule (student / shift / full-time / study-only),
   hours/day available, study style (more reading vs more questions), autonomy preference,
   and current preparedness (starting vs already-strong). Progressive disclosure: ask 2–3
   high-signal questions, infer the rest.
2. **Generator** — produces a time-blocked schedule across **two parallel tracks** (see
   below). Pace, style, and autonomy are orthogonal axes; all three are needed to compute a
   valid plan. Allocate study time per subject roughly in proportion to its question count,
   then let the adaptive loop bias toward weak subtopics.
3. **Adaptive loop** — weekly check-in (how did it feel, did you finish) visibly adjusts the
   plan. The *visible* adjustment is what sells the "coach" feeling.

### TUS structure (corrected — verify the current period against the ÖSYM kılavuz at osym.gov.tr)

TUS is **two separately scored tests of 100 questions each (200 total), 135 minutes per
test** — Temel Tıp Bilimleri (TTBT) and Klinik Tıp Bilimleri (KTBT). The engine runs these
as two parallel tracks; do NOT merge them into one ranking. The per-subject counts below are
conventional figures compiled from recent exams (ÖSYM defines the tests and broad subject
areas and scores by Temel/Klinik rather than publishing per-subject counts), so treat them as
a starting allocation, not gospel.

**Temel Tıp Bilimleri (TTBT) — 100 questions**

| Subject | Questions |
|---|---|
| Tıbbi Biyokimya | 18 |
| Tıbbi Mikrobiyoloji | 18 |
| Tıbbi Patoloji | 18 |
| Tıbbi Farmakoloji | 18 |
| Anatomi | 13 |
| Fizyoloji | 8 |
| Histoloji ve Embriyoloji | 7 |

**Klinik Tıp Bilimleri (KTBT) — 100 questions**

| Subject | Questions |
|---|---|
| Pediatri | 25 |
| Dahiliye (İç Hastalıkları) | 23 |
| Genel Cerrahi | 20 |
| Küçük stajlar (neuro, psych, derm, FTR, etc.) | ~22 |
| Kadın Hastalıkları ve Doğum | 10 |

Planner / taxonomy notes:
- The four 18-question basic subjects (biochemistry, microbiology, pathology, pharmacology)
  are the highest-yield targets on TTBT — front-load them. Microbiology and pharmacology were
  missing from the earlier draft; they are not optional.
- Pediatri (25) is the largest clinical subject, ahead of Dahiliye (23) — weight accordingly.
- ÖSYM officially names only four clinical headings (Dahiliye, Pediatri, Genel Cerrahi,
  Kadın Hastalıkları ve Doğum); "küçük stajlar" (neurology, psychiatry, dermatology, FTR,
  etc.) are folded into those headings. The ~22 figure is a past-exam estimate. Model küçük
  stajlar as subtopics, not as one standalone subject.

---

## 8. Content generation pipeline (questions)

The hard part is not volume — it is producing defensible, single-best-answer questions.
Architecture is **generate → verify → human-approve**, not generate → ship.

### Legal guardrails (encode these; not legal advice)
- Do NOT paraphrase or RAG copyrighted prep-bank questions into the output. Facts/format
  are not protectable; specific vignette wording, patient stories, and distractor sets are.
- Generate novel questions from sources we can use: own notes, licensed textbooks, public
  clinical guidelines (Turkish where they differ), plus the (uncopyrightable) TUS blueprint
  (subject distribution + question format).
- Existing prep questions may be used ONLY privately, as a style/difficulty calibration
  reference and as a held-out evaluation set — never as the seed we paraphrase.

### Pipeline
1. `generate.py` — frontier API authors a question. It MUST output a `source_citation`
   backing the correct answer. Frontier model only — never a local model for authoring.
2. `verify.py` — independent adversarial pass (separate call / model): "Is there more than
   one defensible correct answer? Is the cited guideline current? Is the stem unambiguous?"
   Reject on failure.
3. `tag.py` — assign subject + subtopic against the TUS taxonomy; set `predicted_diff`
   (model estimate + heuristics like number of reasoning steps). Local model acceptable here.
4. `review_gate.py` — push survivors to a Telegram approval queue. The physician approves /
   edits / rejects (~30s each). Only approved questions get `status='approved'`.
5. Post-deployment, a scheduled job overwrites `predicted_diff` with `empirical_diff` from
   the attempt log (item-response-theory style calibration).

---

## 9. Design system

Aim: calm, legible, clinical — not exciting. Audience is stressed adults under time pressure.

- Palette: one primary (blue), one accent for action/correct, one warning for weak/wrong,
  large amount of neutral surface. Navy / ice / gold lineage from prior thesis decks is fine.
- Typography: large, readable question text (questions are the content); sentence case.
- Borders: hairline default borders (`StyleSheet.hairlineWidth` in RN ≈ 0.5px), low-alpha
  neutral; step up border weight/color only for state (selected answer, active subject,
  focused input, flagged-weak topic). Use full borders with `rounded-lg` corners — never a
  rounded corner on a single-sided border (square corners on any `border-left` accent).
  Prefer hairline dividers over drop shadows (flatter reads as more clinical and performs
  better on mobile).
- One clear primary action per screen ("Start today's session").
- Mastery shown as quiet progress bars, not gamified confetti.

---

## 10. Build order / milestones

- **M1 — Data layer.** Repo structure + the three tables as migrations + Supabase wired up.
- **M2 — The loop, minimal.** "Today" screen (one primary action) + one study-session flow
  (serve question → record attempt → show explanation). Seed ~50 placeholder questions.
- **M3 — Diagnosis + adaptation.** Weak-spot query over attempts; plan reweighting; SRS
  scheduling of missed questions; mastery progress bars.
- **M4 — Plan engine UI.** Onboarding (4 questions) + Builder / Generate-for-me modes.
- **M5 — Mock exam mode.** Two tests (Temel + Klinik), 100 questions and 135 minutes each,
  separate Temel / Klinik score estimates.
- Content pipeline (section 8) runs in parallel as a separate effort; seed a few hundred
  well-tagged approved questions before any growth push.

Keep the coaching loop demonstrable from M2 onward — that is the signal that tells us
whether to keep going.

---

## 11. First tasks for Claude Code (do these now, then stop)

1. Save this file as `SPEC.md`.
2. Create the repo structure from section 5 (empty stub files where appropriate).
3. Implement section 6 as SQL migrations under `/backend/migrations`.
4. Build M2: the `today.tsx` screen and the `session.tsx` flow against a small seed of
   ~50 placeholder questions (hardcoded JSON is fine for now), plus the `qbank.py` endpoints
   to serve a question and record an attempt.
5. Stop and report. Do not implement M3+ or anything in section 3's "Deferred" list.
