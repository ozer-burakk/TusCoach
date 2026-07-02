import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { RootStackParamList } from "../lib/types";
import { getTodayQuestions } from "../lib/api";
import { COLORS } from "../lib/theme";

type Props = NativeStackScreenProps<RootStackParamList, "Today">;

export default function TodayScreen({ navigation }: Props) {
  const [questionIds, setQuestionIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    getTodayQuestions()
      .then(setQuestionIds)
      .catch(() => setError("Plan yüklenemedi. Bağlantıyı kontrol edin."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const dateLabel = new Date().toLocaleDateString("tr-TR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <View style={styles.container}>
      <Text style={styles.appLabel}>TUSCOACH</Text>
      <Text style={styles.dateText}>{dateLabel}</Text>

      <View style={styles.divider} />

      {loading && (
        <ActivityIndicator
          color={COLORS.primary}
          size="large"
          style={styles.loader}
        />
      )}

      {error && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={load} style={styles.retryButton}>
            <Text style={styles.retryText}>Tekrar dene</Text>
          </TouchableOpacity>
        </View>
      )}

      {!loading && !error && (
        <View style={styles.content}>
          <Text style={styles.sessionLabel}>Bugünkü oturum</Text>
          <Text style={styles.countText}>
            {questionIds.length} soru sırada
          </Text>

          <TouchableOpacity
            style={[
              styles.startButton,
              questionIds.length === 0 && styles.startButtonDisabled,
            ]}
            onPress={() =>
              navigation.navigate("Session", { questionIds })
            }
            disabled={questionIds.length === 0}
            activeOpacity={0.85}
          >
            <Text style={styles.startButtonText}>Oturumu Başlat</Text>
          </TouchableOpacity>

          {questionIds.length === 0 && (
            <Text style={styles.emptyText}>
              Bugün için planlanmış soru yok.
            </Text>
          )}

          {/* Mock exam entry */}
          <View style={styles.mockSection}>
            <Text style={styles.mockSectionLabel}>Deneme Sınavı</Text>
            <View style={styles.mockButtons}>
              <TouchableOpacity
                style={styles.mockBtn}
                onPress={() => navigation.navigate("MockExam", { test: "temel" })}
                activeOpacity={0.8}
              >
                <Text style={styles.mockBtnLabel}>Temel</Text>
                <Text style={styles.mockBtnSub}>100 soru · 135 dk</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.mockBtn}
                onPress={() => navigation.navigate("MockExam", { test: "klinik" })}
                activeOpacity={0.8}
              >
                <Text style={styles.mockBtnLabel}>Klinik</Text>
                <Text style={styles.mockBtnSub}>100 soru · 135 dk</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.links}>
            <TouchableOpacity
              style={styles.link}
              onPress={() => navigation.navigate("Progress")}
            >
              <Text style={styles.linkText}>İlerlemeni gör</Text>
            </TouchableOpacity>
            <Text style={styles.linkDot}>·</Text>
            <TouchableOpacity
              style={styles.link}
              onPress={() => navigation.navigate("Plan")}
            >
              <Text style={styles.linkText}>Planım</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 24,
    paddingTop: 64,
  },
  appLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.textMuted,
    letterSpacing: 2,
    marginBottom: 6,
  },
  dateText: {
    fontSize: 26,
    fontWeight: "600",
    color: COLORS.text,
    lineHeight: 34,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.border,
    marginVertical: 28,
  },
  loader: {
    marginTop: 40,
  },
  errorBox: {
    marginTop: 40,
    gap: 12,
  },
  errorText: {
    fontSize: 15,
    color: COLORS.wrong,
  },
  retryButton: {
    alignSelf: "flex-start",
  },
  retryText: {
    fontSize: 14,
    color: COLORS.accent,
    fontWeight: "500",
  },
  content: {
    flex: 1,
  },
  sessionLabel: {
    fontSize: 18,
    fontWeight: "500",
    color: COLORS.text,
    marginBottom: 4,
  },
  countText: {
    fontSize: 15,
    color: COLORS.textMuted,
    marginBottom: 48,
  },
  startButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 16,
    paddingHorizontal: 24,
    alignItems: "center",
  },
  startButtonDisabled: {
    backgroundColor: COLORS.border,
  },
  startButtonText: {
    color: COLORS.white,
    fontSize: 17,
    fontWeight: "600",
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: "center",
    marginTop: 20,
  },
  mockSection: {
    marginTop: 36,
  },
  mockSectionLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.textMuted,
    letterSpacing: 1,
    marginBottom: 10,
    textTransform: "uppercase",
  },
  mockButtons: {
    flexDirection: "row",
    gap: 12,
  },
  mockBtn: {
    flex: 1,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
    backgroundColor: COLORS.white,
  },
  mockBtnLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.text,
  },
  mockBtnSub: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 3,
  },
  links: {
    flexDirection: "row",
    alignSelf: "center",
    alignItems: "center",
    marginTop: 24,
    gap: 8,
  },
  link: {},
  linkText: {
    fontSize: 14,
    color: COLORS.textMuted,
    fontWeight: "500",
  },
  linkDot: {
    fontSize: 14,
    color: COLORS.border,
  },
});
