import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { RootStackParamList } from "../lib/types";
import { getQuestion, recordAttempt, Question, AttemptResult } from "../lib/api";
import { COLORS } from "../lib/theme";

type Props = NativeStackScreenProps<RootStackParamList, "Session">;

// Placeholder user id until real auth is wired
const PLACEHOLDER_USER_ID = "00000000-0000-0000-0000-000000000001";

type Phase = "loading" | "answering" | "revealed" | "done" | "error";

export default function SessionScreen({ route, navigation }: Props) {
  const { questionIds } = route.params;

  const [currentIdx, setCurrentIdx] = useState(0);
  const [question, setQuestion] = useState<Question | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [submitting, setSubmitting] = useState(false);
  const [score, setScore] = useState({ correct: 0, total: 0 });

  useEffect(() => {
    if (currentIdx >= questionIds.length) {
      setPhase("done");
      return;
    }
    setPhase("loading");
    setQuestion(null);
    setSelectedKey(null);
    setResult(null);
    getQuestion(questionIds[currentIdx])
      .then((q) => {
        setQuestion(q);
        setPhase("answering");
      })
      .catch(() => setPhase("error"));
  }, [currentIdx, questionIds]);

  async function handleSelect(key: string) {
    if (phase !== "answering" || submitting) return;
    setSelectedKey(key);
    setSubmitting(true);
    try {
      const res = await recordAttempt({
        user_id: PLACEHOLDER_USER_ID,
        question_id: questionIds[currentIdx],
        chosen_key: key,
      });
      setResult(res);
      setScore((s) => ({
        correct: s.correct + (res.is_correct ? 1 : 0),
        total: s.total + 1,
      }));
      setPhase("revealed");
    } catch {
      setPhase("error");
    } finally {
      setSubmitting(false);
    }
  }

  function handleNext() {
    setCurrentIdx((i) => i + 1);
  }

  // ── Done screen ──────────────────────────────────────────────────────────
  if (phase === "done") {
    const pct =
      score.total > 0 ? Math.round((score.correct / score.total) * 100) : 0;
    return (
      <View style={styles.container}>
        <View style={styles.doneBox}>
          <Text style={styles.doneTitle}>Oturum tamamlandı</Text>
          <Text style={styles.doneScore}>
            {score.correct} / {score.total} doğru
          </Text>
          <Text style={styles.donePct}>{pct}%</Text>
          <TouchableOpacity
            style={styles.homeButton}
            onPress={() => navigation.navigate("Today")}
          >
            <Text style={styles.homeButtonText}>Ana sayfaya dön</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ── Error screen ─────────────────────────────────────────────────────────
  if (phase === "error") {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>
          Bir hata oluştu. Lütfen tekrar deneyin.
        </Text>
        <TouchableOpacity
          style={styles.homeButton}
          onPress={() => navigation.navigate("Today")}
        >
          <Text style={styles.homeButtonText}>Ana sayfaya dön</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ── Loading ───────────────────────────────────────────────────────────────
  if (phase === "loading" || !question) {
    return (
      <View style={styles.container}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  // ── Question screen ───────────────────────────────────────────────────────
  const isRevealed = phase === "revealed";

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
    >
      {/* Progress bar */}
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            { width: `${((currentIdx) / questionIds.length) * 100}%` },
          ]}
        />
      </View>
      <Text style={styles.progressLabel}>
        {currentIdx + 1} / {questionIds.length}
      </Text>

      {/* Subject tag */}
      <Text style={styles.subjectTag}>
        {question.subject.toUpperCase()} · {question.test.toUpperCase()}
      </Text>

      {/* Stem */}
      <Text style={styles.stem}>{question.stem}</Text>

      <View style={styles.divider} />

      {/* Options */}
      {question.options.map((opt) => {
        const isSelected = selectedKey === opt.key;
        const isCorrect = result?.correct_key === opt.key;
        const isWrong = isSelected && !result?.is_correct;

        let borderColor = COLORS.border;
        let bgColor = COLORS.white;
        let textColor = COLORS.text;

        if (isRevealed) {
          if (isCorrect) {
            borderColor = COLORS.correct;
            bgColor = "#F0FDF4";
            textColor = COLORS.correct;
          } else if (isWrong) {
            borderColor = COLORS.wrong;
            bgColor = "#FEF2F2";
            textColor = COLORS.wrong;
          }
        } else if (isSelected) {
          borderColor = COLORS.accent;
          bgColor = "#EFF6FF";
        }

        return (
          <TouchableOpacity
            key={opt.key}
            style={[
              styles.option,
              { borderColor, backgroundColor: bgColor },
            ]}
            onPress={() => handleSelect(opt.key)}
            disabled={isRevealed || submitting}
            activeOpacity={0.75}
          >
            <Text style={[styles.optionKey, { color: textColor }]}>
              {opt.key}
            </Text>
            <Text style={[styles.optionText, { color: textColor }]}>
              {opt.text}
            </Text>
          </TouchableOpacity>
        );
      })}

      {/* Explanation */}
      {isRevealed && result && (
        <View
          style={[
            styles.explanation,
            {
              borderLeftColor: result.is_correct ? COLORS.correct : COLORS.wrong,
            },
          ]}
        >
          <Text
            style={[
              styles.explanationVerdict,
              { color: result.is_correct ? COLORS.correct : COLORS.wrong },
            ]}
          >
            {result.is_correct ? "Doğru" : "Yanlış"}
          </Text>
          <Text style={styles.explanationText}>{result.explanation}</Text>
        </View>
      )}

      {/* Next button */}
      {isRevealed && (
        <TouchableOpacity
          style={styles.nextButton}
          onPress={handleNext}
          activeOpacity={0.85}
        >
          <Text style={styles.nextButtonText}>
            {currentIdx + 1 < questionIds.length
              ? "Sonraki soru"
              : "Sonuçları gör"}
          </Text>
        </TouchableOpacity>
      )}

      {submitting && (
        <ActivityIndicator
          color={COLORS.primary}
          style={styles.submittingIndicator}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  scroll: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 48,
  },
  progressTrack: {
    height: 3,
    backgroundColor: COLORS.border,
    borderRadius: 2,
    marginBottom: 6,
    overflow: "hidden",
  },
  progressFill: {
    height: 3,
    backgroundColor: COLORS.primary,
    borderRadius: 2,
  },
  progressLabel: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: "right",
    marginBottom: 20,
  },
  subjectTag: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.textMuted,
    letterSpacing: 1,
    marginBottom: 12,
  },
  stem: {
    fontSize: 17,
    color: COLORS.text,
    lineHeight: 26,
    fontWeight: "400",
    marginBottom: 20,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.border,
    marginBottom: 16,
  },
  option: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    gap: 10,
  },
  optionKey: {
    fontSize: 15,
    fontWeight: "700",
    width: 20,
    marginTop: 1,
  },
  optionText: {
    fontSize: 15,
    lineHeight: 22,
    flex: 1,
  },
  explanation: {
    borderLeftWidth: 3,
    paddingLeft: 14,
    marginTop: 20,
    marginBottom: 8,
  },
  explanationVerdict: {
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  explanationText: {
    fontSize: 15,
    color: COLORS.text,
    lineHeight: 23,
  },
  nextButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 28,
  },
  nextButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "600",
  },
  submittingIndicator: {
    marginTop: 20,
  },
  doneBox: {
    alignItems: "center",
    gap: 12,
  },
  doneTitle: {
    fontSize: 22,
    fontWeight: "600",
    color: COLORS.text,
  },
  doneScore: {
    fontSize: 18,
    color: COLORS.textMuted,
  },
  donePct: {
    fontSize: 48,
    fontWeight: "700",
    color: COLORS.primary,
    marginVertical: 8,
  },
  homeButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 32,
    marginTop: 16,
  },
  homeButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "600",
  },
  errorText: {
    fontSize: 15,
    color: COLORS.wrong,
    marginBottom: 24,
    textAlign: "center",
  },
});
