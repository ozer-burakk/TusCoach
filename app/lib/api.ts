const BASE_URL =
  (process.env.EXPO_PUBLIC_API_URL as string | undefined) ??
  "http://localhost:8000";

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

export async function getTodayQuestions(): Promise<string[]> {
  const res = await fetch(`${BASE_URL}/questions/today`);
  if (!res.ok) throw new Error("Failed to fetch today's questions");
  const data = (await res.json()) as { question_ids: string[] };
  return data.question_ids;
}

export async function getQuestion(id: string): Promise<Question> {
  const res = await fetch(`${BASE_URL}/questions/${id}`);
  if (!res.ok) throw new Error(`Failed to fetch question ${id}`);
  return res.json() as Promise<Question>;
}

export async function recordAttempt(params: {
  user_id: string;
  question_id: string;
  chosen_key: string;
}): Promise<AttemptResult> {
  const res = await fetch(`${BASE_URL}/attempts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error("Failed to record attempt");
  return res.json() as Promise<AttemptResult>;
}
