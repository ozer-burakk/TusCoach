import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { RootStackParamList } from "../lib/types";
import {
  Question,
  ExamResult,
  startMockExam,
  getQuestions,
  submitMockExam,
} from "../lib/api";
import { COLORS } from "../lib/theme";

type Props = NativeStackScreenProps<RootStackParamList, "MockExam">;

type Phase = "loading" | "exam" | "submitting" | "result";

const TEST_LABELS: Record<string, string> = {
  temel: "TEMEL TIP BİLİMLERİ",
  klinik: "KLİNİK TIP BİLİMLERİ",
};

const SUBJECT_LABELS: Record<string, string> = {
  biyokimya: "Biyokimya",
  mikrobiyoloji: "Mikrobiyoloji",
  patoloji: "Patoloji",
  farmakoloji: "Farmakoloji",
  anatomi: "Anatomi",
  fizyoloji: "Fizyoloji",
  histoloji: "Histoloji ve Embriyoloji",
  pediatri: "Pediatri",
  dahiliye: "Dahiliye",
  cerrahi: "Genel Cerrahi",
  kucuk_stajlar: "Küçük Stajlar",
  kadin_dogum: "Kadın Hastalıkları ve Doğum",
};

function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

const OPTION_KEYS = ["A", "B", "C", "D", "E"];

export default function MockExamScreen({ route, navigation }: Props) {
  const { test } = route.params;

  const [phase, setPhase] = useState<Phase>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState("");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [timeUp, setTimeUp] = useState(false);
  const [result, setResult] = useState<ExamResult | null>(null);

  // Ref so timer callback always sees latest answers/sessionId without
  // being recreated on every render.
  const answersRef = useRef(answers);
  const sessionIdRef = useRef(sessionId);
  useEffect(() => { answersRef.current = answers; }, [answers]);
  useEffect(() => { sessionIdRef.current = sessionId; }, [sessionId]);

  // ── Load exam on mount ─────────────────────────────────────────────────────
  useEffect(() => {
    startMockExam(test)
      .then(async (session) => {
        const qs = await getQuestions(session.question_ids);
        setSessionId(session.session_id);
        setQuestions(qs);
        setSecondsLeft(session.duration_seconds);
        setPhase("exam");
      })
      .catch(() => setLoadError("Sınav başlatılamadı. Bağlantıyı kontrol et."));
  }, []);

  // ── Countdown timer ────────────────────────────────────────────────────────
  useEffect(() => {
    if (phase !== "exam") return;
    const id = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setTimeUp(true);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [phase]);

  // ── Auto-submit when time is up ────────────────────────────────────────────
  useEffect(() => {
    if (timeUp && phase === "exam") {
      doSubmit();
    }
  }, [timeUp]);

  // ── Actions ────────────────────────────────────────────────────────────────

  const doSubmit = useCallback(async () => {
    setPhase("submitting");
    try {
      const r = await submitMockExam(sessionIdRef.current, answersRef.current);
      setResult(r);
      setPhase("result");
    } catch {
      setPhase("exam");
      Alert.alert("Hata", "Teslim başarısız. Tekrar dene.");
    }
  }, []);

  function confirmSubmit() {
    Alert.alert(
      "Sınavı teslim et?",
      `${Object.keys(answers).length} / ${questions.length} soru yanıtlandı.`,
      [
        { text: "Vazgeç", style: "cancel" },
        { text: "Teslim Et", style: "destructive", onPress: doSubmit },
      ]
    );
  }

  function selectAnswer(questionId: string, key: string) {
    setAnswers((prev) => ({ ...prev, [questionId]: key }));
  }

  // ── Render: loading ────────────────────────────────────────────────────────
  if (phase === "loading") {
    return (
      <View style={styles.centered}>
        {loadError ? (
          <>
            <Text style={styles.errorText}>{loadError}</Text>
            <TouchableOpacity onPress={() => navigation.goBack()}>
              <Text style={styles.linkText}>Geri dön</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <ActivityIndicator color={COLORS.primary} size="large" />
            <Text style={styles.loadingText}>Sınav hazırlanıyor…</Text>
          </>
        )}
      </View>
    );
  }

  // ── Render: submitting ─────────────────────────────────────────────────────
  if (phase === "submitting") {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={COLORS.primary} size="large" />
        <Text style={styles.loadingText}>Puanlanıyor…</Text>
      </View>
    );
  }

  // ── Render: result ─────────────────────────────────────────────────────────
  if (phase === "result" && result) {
    const pct = result.score_pct;
    const barColor =
      pct >= 70 ? COLORS.correct : pct >= 50 ? COLORS.accent : COLORS.wrong;

    return (
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.resultContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.resultTitle}>{TEST_LABELS[result.test] ?? result.test}</Text>
        <Text style={styles.resultSubtitle}>Sınav Tamamlandı</Text>

        <View style={styles.resultScoreBox}>
          <Text style={[styles.resultPct, { color: barColor }]}>{pct}%</Text>
          <Text style={styles.resultFraction}>
            {result.correct} / {result.total} doğru
          </Text>
          {/* Overall score bar */}
          <View style={styles.scoreBarTrack}>
            <View
              style={[
                styles.scoreBarFill,
                { width: `${pct}%` as any, backgroundColor: barColor },
              ]}
            />
          </View>
        </View>

        <Text style={styles.sectionLabel}>Konulara Göre</Text>
        <View style={styles.subjectRows}>
          {Object.entries(result.by_subject).map(([subject, sr]) => {
            const ratio = sr.total > 0 ? sr.correct / sr.total : 0;
            return (
              <View key={subject} style={styles.subjectRow}>
                <Text style={styles.subjectName} numberOfLines={1}>
                  {SUBJECT_LABELS[subject] ?? subject}
                </Text>
                <View style={styles.subjectBarTrack}>
                  <View style={[styles.subjectBarFill, { flex: ratio }]} />
                  <View style={{ flex: 1 - ratio }} />
                </View>
                <Text style={styles.subjectFraction}>
                  {sr.correct}/{sr.total}
                </Text>
              </View>
            );
          })}
        </View>

        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() => navigation.replace("MockExam", { test: result.test })}
          activeOpacity={0.85}
        >
          <Text style={styles.primaryBtnText}>Tekrar Dene</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.ghostBtn}
          onPress={() => navigation.navigate("Today")}
          activeOpacity={0.8}
        >
          <Text style={styles.ghostBtnText}>Ana Sayfa</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  // ── Render: exam ───────────────────────────────────────────────────────────
  const q = questions[currentIndex];
  const timerColor =
    secondsLeft < 300 ? COLORS.wrong : secondsLeft < 600 ? COLORS.accent : COLORS.text;

  return (
    <View style={styles.container}>
      {/* Fixed header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{TEST_LABELS[test] ?? test}</Text>
        <View style={styles.headerRight}>
          <Text style={[styles.timer, { color: timerColor }]}>
            {formatTime(secondsLeft)}
          </Text>
          <TouchableOpacity
            style={styles.submitBtn}
            onPress={confirmSubmit}
            activeOpacity={0.8}
          >
            <Text style={styles.submitBtnText}>Teslim Et</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.examContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Question counter */}
        <Text style={styles.counter}>
          Soru {currentIndex + 1} / {questions.length}
        </Text>

        {/* Navigation dot grid */}
        <View style={styles.dotGrid}>
          {questions.map((_, i) => {
            const answered = !!answers[questions[i].id];
            const current = i === currentIndex;
            return (
              <TouchableOpacity
                key={i}
                style={[
                  styles.dot,
                  answered && styles.dotAnswered,
                  current && styles.dotCurrent,
                ]}
                onPress={() => setCurrentIndex(i)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.dotText,
                    answered && styles.dotTextAnswered,
                    current && styles.dotTextCurrent,
                  ]}
                >
                  {i + 1}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.divider} />

        {/* Question stem */}
        {q && (
          <>
            <Text style={styles.stem}>{q.stem}</Text>

            <View style={styles.options}>
              {q.options.map((opt) => {
                const selected = answers[q.id] === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[styles.option, selected && styles.optionSelected]}
                    onPress={() => selectAnswer(q.id, opt.key)}
                    activeOpacity={0.7}
                  >
                    <View
                      style={[styles.optionKey, selected && styles.optionKeySelected]}
                    >
                      <Text
                        style={[
                          styles.optionKeyText,
                          selected && styles.optionKeyTextSelected,
                        ]}
                      >
                        {opt.key}
                      </Text>
                    </View>
                    <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                      {opt.text}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        {/* Prev / Next navigation */}
        <View style={styles.navRow}>
          <TouchableOpacity
            style={[styles.navBtn, currentIndex === 0 && styles.navBtnDisabled]}
            onPress={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            disabled={currentIndex === 0}
            activeOpacity={0.7}
          >
            <Text style={styles.navBtnText}>← Önceki</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.navBtn,
              currentIndex === questions.length - 1 && styles.navBtnDisabled,
            ]}
            onPress={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
            disabled={currentIndex === questions.length - 1}
            activeOpacity={0.7}
          >
            <Text style={styles.navBtnText}>Sonraki →</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.surface },
  scroll: { flex: 1 },
  centered: {
    flex: 1,
    backgroundColor: COLORS.surface,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
    paddingHorizontal: 32,
  },
  errorText: { fontSize: 15, color: COLORS.wrong, textAlign: "center" },
  loadingText: { fontSize: 14, color: COLORS.textMuted, marginTop: 8 },
  linkText: { fontSize: 14, color: COLORS.accent, fontWeight: "500" },

  // Exam header
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  headerTitle: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.textMuted,
    letterSpacing: 0.5,
    flex: 1,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  timer: {
    fontSize: 17,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  submitBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 7,
    paddingVertical: 7,
    paddingHorizontal: 14,
  },
  submitBtnText: { fontSize: 13, fontWeight: "600", color: COLORS.white },

  // Exam body
  examContent: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 },
  counter: { fontSize: 13, color: COLORS.textMuted, marginBottom: 12 },

  // Dot grid
  dotGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 16,
  },
  dot: {
    width: 28,
    height: 28,
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
  },
  dotAnswered: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  dotCurrent: {
    borderColor: COLORS.accent,
    borderWidth: 1.5,
  },
  dotText: { fontSize: 11, color: COLORS.textMuted },
  dotTextAnswered: { color: COLORS.white, fontWeight: "600" },
  dotTextCurrent: { color: COLORS.accent, fontWeight: "600" },

  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.border,
    marginBottom: 20,
  },

  // Question
  stem: {
    fontSize: 16,
    color: COLORS.text,
    lineHeight: 24,
    marginBottom: 24,
  },
  options: { gap: 10, marginBottom: 32 },
  option: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 14,
    backgroundColor: COLORS.white,
  },
  optionSelected: {
    borderColor: COLORS.primary,
    borderWidth: 1.5,
    backgroundColor: "#EEF3FF",
  },
  optionKey: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  optionKeySelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  optionKeyText: { fontSize: 12, fontWeight: "600", color: COLORS.textMuted },
  optionKeyTextSelected: { color: COLORS.white },
  optionText: { fontSize: 15, color: COLORS.text, flex: 1, lineHeight: 22 },
  optionTextSelected: { color: COLORS.primary },

  // Navigation row
  navRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  navBtn: {
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  navBtnDisabled: { opacity: 0.3 },
  navBtnText: { fontSize: 14, color: COLORS.accent, fontWeight: "500" },

  // Result
  resultContent: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 48 },
  resultTitle: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.textMuted,
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  resultSubtitle: {
    fontSize: 22,
    fontWeight: "600",
    color: COLORS.text,
    marginBottom: 28,
  },
  resultScoreBox: {
    alignItems: "center",
    marginBottom: 32,
  },
  resultPct: {
    fontSize: 56,
    fontWeight: "700",
    lineHeight: 64,
  },
  resultFraction: {
    fontSize: 16,
    color: COLORS.textMuted,
    marginBottom: 16,
  },
  scoreBarTrack: {
    width: "100%",
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.border,
    overflow: "hidden",
  },
  scoreBarFill: {
    height: 8,
    borderRadius: 4,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textMuted,
    letterSpacing: 0.5,
    marginBottom: 14,
  },
  subjectRows: { gap: 10, marginBottom: 36 },
  subjectRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  subjectName: { fontSize: 13, color: COLORS.text, width: 130 },
  subjectBarTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    flexDirection: "row",
    backgroundColor: COLORS.border,
    overflow: "hidden",
  },
  subjectBarFill: { height: 6, backgroundColor: COLORS.primary },
  subjectFraction: {
    fontSize: 12,
    color: COLORS.textMuted,
    width: 36,
    textAlign: "right",
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 16,
    alignItems: "center",
    marginBottom: 12,
  },
  primaryBtnText: { color: COLORS.white, fontSize: 17, fontWeight: "600" },
  ghostBtn: {
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
  },
  ghostBtnText: { color: COLORS.textMuted, fontSize: 15, fontWeight: "500" },
});
