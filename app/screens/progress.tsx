import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  StyleSheet,
} from "react-native";
import { getMastery, SubjectMastery } from "../lib/api";
import { COLORS } from "../lib/theme";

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
  genel_cerrahi: "Genel Cerrahi",
};

const TEST_LABELS: Record<string, string> = {
  temel: "Temel Tıp Bilimleri",
  klinik: "Klinik Tıp Bilimleri",
};

function barColor(rate: number | null): string {
  if (rate === null) return COLORS.border;
  if (rate < 0.5) return COLORS.wrong;
  if (rate < 0.8) return COLORS.accent;
  return COLORS.correct;
}

export default function ProgressScreen() {
  const [data, setData] = useState<SubjectMastery[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    getMastery()
      .then(setData)
      .catch(() => setError("İlerleme yüklenemedi."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity onPress={load}>
          <Text style={styles.retryText}>Tekrar dene</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const temel = data.filter((d) => d.test === "temel");
  const klinik = data.filter((d) => d.test === "klinik");

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <Section title={TEST_LABELS.temel} items={temel} />
      <Section title={TEST_LABELS.klinik} items={klinik} />
    </ScrollView>
  );
}

function Section({
  title,
  items,
}: {
  title: string;
  items: SubjectMastery[];
}) {
  if (items.length === 0) return null;
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {items.map((item) => (
        <SubjectRow key={item.subject} item={item} />
      ))}
    </View>
  );
}

function SubjectRow({ item }: { item: SubjectMastery }) {
  const label = SUBJECT_LABELS[item.subject] ?? item.subject;
  const pct = item.rate === null ? 0 : Math.round(item.rate * 100);
  const fillColor = barColor(item.rate);

  return (
    <View style={styles.row}>
      <View style={styles.rowHeader}>
        <Text style={styles.subjectLabel}>{label}</Text>
        <Text style={styles.subjectStat}>
          {item.attempts === 0
            ? "Henüz yok"
            : `${pct}% · ${item.attempts} soru`}
        </Text>
      </View>
      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            { width: `${pct}%`, backgroundColor: fillColor },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: COLORS.surface },
  content: { padding: 20, paddingTop: 24, paddingBottom: 48 },
  center: {
    flex: 1,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  errorText: {
    fontSize: 15,
    color: COLORS.wrong,
    marginBottom: 16,
    textAlign: "center",
  },
  retryText: {
    fontSize: 14,
    color: COLORS.accent,
    fontWeight: "500",
  },
  section: { marginBottom: 28 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textMuted,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    marginBottom: 14,
  },
  row: { marginBottom: 16 },
  rowHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  subjectLabel: {
    fontSize: 15,
    color: COLORS.text,
    fontWeight: "500",
  },
  subjectStat: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  track: {
    height: 6,
    backgroundColor: COLORS.border,
    borderRadius: 3,
    overflow: "hidden",
  },
  fill: {
    height: 6,
    borderRadius: 3,
  },
});
