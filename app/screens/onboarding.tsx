import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { RootStackParamList } from "../lib/types";
import { submitOnboarding } from "../lib/api";
import { COLORS } from "../lib/theme";

type Props = NativeStackScreenProps<RootStackParamList, "Onboarding">;

type Schedule = "student" | "shift" | "full_time" | "study_only";
type Style = "reading" | "questions" | "mixed";
type Preparedness = "starting" | "some" | "strong";

interface Answers {
  schedule: Schedule | null;
  hours_per_day: number | null;
  style: Style | null;
  preparedness: Preparedness | null;
}

const STEPS = [
  {
    key: "schedule" as const,
    question: "Durumun ne?",
    subtitle: "Haftada kaç gün çalışabileceğini tahmin edeceğiz.",
    options: [
      { value: "student" as Schedule, label: "Tıp öğrencisiyim" },
      { value: "shift" as Schedule, label: "Asistan doktorum (nöbet tutuyorum)" },
      { value: "full_time" as Schedule, label: "Tam zamanlı çalışıyorum" },
      { value: "study_only" as Schedule, label: "Sadece TUS için çalışıyorum" },
    ],
  },
  {
    key: "hours_per_day" as const,
    question: "Günde kaç saat çalışabilirsin?",
    subtitle: "Ortalama bir günü düşün.",
    options: [
      { value: 2, label: "1–2 saat" },
      { value: 4, label: "3–4 saat" },
      { value: 6, label: "5–6 saat" },
      { value: 8, label: "7 saat veya daha fazla" },
    ],
  },
  {
    key: "style" as const,
    question: "Nasıl çalışmayı tercih edersin?",
    subtitle: "Planını buna göre dengeleyelim.",
    options: [
      { value: "reading" as Style, label: "Çoğunlukla konu çalışarak" },
      { value: "mixed" as Style, label: "Konu ve soru karışık" },
      { value: "questions" as Style, label: "Çoğunlukla soru çözerek" },
    ],
  },
  {
    key: "preparedness" as const,
    question: "Şu an neredesin?",
    subtitle: "Dürüst ol — plan sana göre ayarlanacak.",
    options: [
      { value: "starting" as Preparedness, label: "Sıfırdan başlıyorum" },
      { value: "some" as Preparedness, label: "Temel bilgilerim var" },
      { value: "strong" as Preparedness, label: "Konuları biliyorum, pratik yapmam lazım" },
    ],
  },
];

export default function OnboardingScreen({ navigation }: Props) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({
    schedule: null,
    hours_per_day: null,
    style: null,
    preparedness: null,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentStep = STEPS[step];
  const currentAnswer = answers[currentStep.key];
  const isLast = step === STEPS.length - 1;

  function selectOption(value: unknown) {
    setAnswers((prev) => ({ ...prev, [currentStep.key]: value }));
  }

  async function advance() {
    if (!isLast) {
      setStep((s) => s + 1);
      return;
    }
    const { schedule, hours_per_day, style, preparedness } = answers;
    if (!schedule || !hours_per_day || !style || !preparedness) return;
    setLoading(true);
    setError(null);
    try {
      await submitOnboarding({ schedule, hours_per_day, style, preparedness });
      navigation.replace("Plan");
    } catch {
      setError("Bağlantı hatası. Backend çalışıyor mu?");
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.dots}>
        {STEPS.map((_, i) => (
          <View
            key={i}
            style={[
              styles.dot,
              i < step && styles.dotDone,
              i === step && styles.dotActive,
            ]}
          />
        ))}
      </View>

      <Text style={styles.question}>{currentStep.question}</Text>
      <Text style={styles.subtitle}>{currentStep.subtitle}</Text>

      <View style={styles.options}>
        {currentStep.options.map((opt) => {
          const selected = currentAnswer === opt.value;
          return (
            <TouchableOpacity
              key={String(opt.value)}
              style={[styles.option, selected && styles.optionSelected]}
              onPress={() => selectOption(opt.value)}
              activeOpacity={0.7}
            >
              <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {error !== null && <Text style={styles.errorText}>{error}</Text>}

      <TouchableOpacity
        style={[styles.button, currentAnswer === null && styles.buttonDisabled]}
        onPress={advance}
        disabled={currentAnswer === null || loading}
        activeOpacity={0.85}
      >
        {loading ? (
          <ActivityIndicator color={COLORS.white} />
        ) : (
          <Text style={styles.buttonText}>
            {isLast ? "Plan Oluştur" : "Devam et"}
          </Text>
        )}
      </TouchableOpacity>

      {step > 0 && !loading && (
        <TouchableOpacity
          style={styles.backLink}
          onPress={() => setStep((s) => s - 1)}
        >
          <Text style={styles.backLinkText}>Geri dön</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 24,
    paddingTop: 80,
  },
  dots: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 40,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.border,
  },
  dotActive: {
    width: 20,
    backgroundColor: COLORS.primary,
  },
  dotDone: {
    backgroundColor: COLORS.accent,
  },
  question: {
    fontSize: 26,
    fontWeight: "600",
    color: COLORS.text,
    marginBottom: 8,
    lineHeight: 34,
  },
  subtitle: {
    fontSize: 15,
    color: COLORS.textMuted,
    marginBottom: 32,
  },
  options: {
    gap: 12,
    marginBottom: 32,
  },
  option: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingVertical: 16,
    paddingHorizontal: 18,
    backgroundColor: COLORS.white,
  },
  optionSelected: {
    borderColor: COLORS.primary,
    borderWidth: 1.5,
    backgroundColor: "#EEF3FF",
  },
  optionText: {
    fontSize: 16,
    color: COLORS.text,
  },
  optionTextSelected: {
    color: COLORS.primary,
    fontWeight: "500",
  },
  button: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 16,
    alignItems: "center",
  },
  buttonDisabled: {
    backgroundColor: COLORS.border,
  },
  buttonText: {
    color: COLORS.white,
    fontSize: 17,
    fontWeight: "600",
  },
  errorText: {
    fontSize: 14,
    color: COLORS.wrong,
    textAlign: "center",
    marginBottom: 16,
  },
  backLink: {
    alignSelf: "center",
    marginTop: 16,
  },
  backLinkText: {
    fontSize: 14,
    color: COLORS.textMuted,
  },
});
