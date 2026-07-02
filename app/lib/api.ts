const BASE_URL =
  (process.env.EXPO_PUBLIC_API_URL as string | undefined) ??
  "http://localhost:8000";

// Placeholder until real auth is wired (Supabase)
export const PLACEHOLDER_USER_ID = "00000000-0000-0000-0000-000000000001";

const FETCH_TIMEOUT_MS = 15000;

// "bypass-tunnel-reminder" skips localtunnel's HTML interstitial page when
// BASE_URL points at a loca.lt tunnel (dev-only network workaround); harmless
// against a normal backend, which simply ignores the unknown header.
async function apiFetch(
  path: string,
  init?: RequestInit,
  timeoutMs: number = FETCH_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: { "bypass-tunnel-reminder": "true", ...init?.headers },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}

export interface Question {
  id: string;
  test: "temel" | "klinik";
  subject: string;
  subtopic: string;
  stem: string;
  options: { key: string; text: string }[];
}

export interface AttemptResult {
  is_correct: boolean;
  correct_key: string;
  explanation: string;
}

export interface SubjectMastery {
  test: "temel" | "klinik";
  subject: string;
  attempts: number;
  correct: number;
  rate: number | null;
}

export async function getTodayQuestions(
  userId: string = PLACEHOLDER_USER_ID
): Promise<string[]> {
  const res = await apiFetch(
    `/questions/today?user_id=${encodeURIComponent(userId)}`
  );
  if (!res.ok) throw new Error("Failed to fetch today's questions");
  const data = (await res.json()) as { question_ids: string[] };
  return data.question_ids;
}

export async function getQuestion(id: string): Promise<Question> {
  const res = await apiFetch(`/questions/${id}`);
  if (!res.ok) throw new Error(`Failed to fetch question ${id}`);
  return res.json() as Promise<Question>;
}

export async function recordAttempt(params: {
  user_id: string;
  question_id: string;
  chosen_key: string;
}): Promise<AttemptResult> {
  const res = await apiFetch(`/attempts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error("Failed to record attempt");
  return res.json() as Promise<AttemptResult>;
}

export async function getMastery(
  userId: string = PLACEHOLDER_USER_ID
): Promise<SubjectMastery[]> {
  const res = await apiFetch(
    `/progress/mastery?user_id=${encodeURIComponent(userId)}`
  );
  if (!res.ok) throw new Error("Failed to fetch mastery");
  return res.json() as Promise<SubjectMastery[]>;
}

// ── Plan (M4) ─────────────────────────────────────────────────────────────────

export interface StudyPlan {
  schedule: "student" | "shift" | "full_time" | "study_only";
  hours_per_day: number;
  style: "reading" | "questions" | "mixed";
  preparedness: "starting" | "some" | "strong";
  sessions_per_week: number;
  temel_minutes: number;
  klinik_minutes: number;
  temel_subjects: Record<string, number>;
  klinik_subjects: Record<string, number>;
}

export interface OnboardingAnswers {
  schedule: "student" | "shift" | "full_time" | "study_only";
  hours_per_day: number;
  style: "reading" | "questions" | "mixed";
  preparedness: "starting" | "some" | "strong";
}

// Short timeout so startup isn't blocked waiting for a plan that may not exist.
const PLAN_CHECK_TIMEOUT_MS = 3000;

export async function getPlan(
  userId: string = PLACEHOLDER_USER_ID
): Promise<StudyPlan | null> {
  const res = await apiFetch(
    `/plan/${encodeURIComponent(userId)}`,
    undefined,
    PLAN_CHECK_TIMEOUT_MS
  );
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Failed to fetch plan");
  return res.json() as Promise<StudyPlan>;
}

export async function submitOnboarding(
  answers: OnboardingAnswers,
  userId: string = PLACEHOLDER_USER_ID
): Promise<StudyPlan> {
  const res = await apiFetch("/plan/onboard", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user_id: userId, ...answers }),
  });
  if (!res.ok) throw new Error("Failed to save onboarding answers");
  return res.json() as Promise<StudyPlan>;
}

export async function updatePlan(
  updates: { temel_minutes: number; klinik_minutes: number; sessions_per_week: number },
  userId: string = PLACEHOLDER_USER_ID
): Promise<StudyPlan> {
  const res = await apiFetch(`/plan/${encodeURIComponent(userId)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  if (!res.ok) throw new Error("Failed to update plan");
  return res.json() as Promise<StudyPlan>;
}

// ── Mock exam (M5) ─────────────────────────────────────────────────────────────

export interface MockSession {
  session_id: string;
  test: "temel" | "klinik";
  question_ids: string[];
  duration_seconds: number;
}

export interface SubjectResult {
  correct: number;
  total: number;
}

export interface ExamResult {
  session_id: string;
  test: "temel" | "klinik";
  correct: number;
  total: number;
  score_pct: number;
  by_subject: Record<string, SubjectResult>;
}

export async function getQuestions(ids: string[]): Promise<Question[]> {
  return Promise.all(ids.map(getQuestion));
}

export async function startMockExam(
  test: "temel" | "klinik",
  userId: string = PLACEHOLDER_USER_ID
): Promise<MockSession> {
  const res = await apiFetch("/mock/sessions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user_id: userId, test }),
  });
  if (!res.ok) throw new Error("Failed to start mock exam");
  return res.json() as Promise<MockSession>;
}

export async function submitMockExam(
  sessionId: string,
  answers: Record<string, string>
): Promise<ExamResult> {
  const res = await apiFetch(
    `/mock/sessions/${encodeURIComponent(sessionId)}/submit`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers }),
    }
  );
  if (!res.ok) throw new Error("Failed to submit mock exam");
  return res.json() as Promise<ExamResult>;
}
