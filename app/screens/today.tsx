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
import { COLORS, BORDER_WIDTH } from "../lib/theme";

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
});
