import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { RootStackParamList } from "../lib/types";
import { getPlan, updatePlan, StudyPlan } from "../lib/api";
import { COLORS } from "../lib/theme";

type Props = NativeStackScreenProps<RootStackParamList, "Plan">;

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

// ── Sub-components ─────────────────────────────────────────────────────────────

function SubjectBars({
  subjects,
  minutesPerDay,
}: {
  subjects: Record<string, number>;
  minutesPerDay: number;
}) {
  const total = Object.values(subjects).reduce((a, b) => a + b, 0);
  return (
    <View style={styles.barsContainer}>
      {Object.entries(subjects).map(([key, count]) => {
        const ratio = total > 0 ? count / total : 0;
        const mins = Math.round(minutesPerDay * ratio);
        return (
          <View key={key} style={styles.barRow}>
            <Text style={styles.barLabel} numberOfLines={1}>
              {SUBJECT_LABELS[key] ?? key}
            </Text>
            <View style={styles.barTrack}>
              <View style={[styles.barFill, { flex: ratio }]} />
              <View style={{ flex: 1 - ratio }} />
            </View>
            <Text style={styles.barMinutes}>{mins} dk</Text>
          </View>
        );
      })}
    </View>
  );
}

function BuilderRow({
  label,
  value,
  unit,
  step,
  min,
  max,
  onAdjust,
}: {
  label: string;
  value: number;
  unit: string;
  step: number;
  min: number;
  max: number;
  onAdjust: (delta: number) => void;
}) {
  return (
    <View style={styles.builderRow}>
      <Text style={styles.builderLabel}>{label}</Text>
      <View style={styles.stepper}>
        <TouchableOpacity
          style={[styles.stepBtn, value <= min && styles.stepBtnDisabled]}
          onPress={() => onAdjust(-step)}
          disabled={value <= min}
          activeOpacity={0.7}
        >
          <Text style={styles.stepBtnText}>−</Text>
        </TouchableOpacity>
        <Text style={styles.stepValue}>
          {value} {unit}
        </Text>
        <TouchableOpacity
          style={[styles.stepBtn, value >= max && styles.stepBtnDisabled]}
          onPress={() => onAdjust(step)}
          disabled={value >= max}
          activeOpacity={0.7}
        >
          <Text style={styles.stepBtnText}>+</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ── Screen ────────────────────────────────────────────────────────────────────

type BuilderEdits = {
  temel_minutes: number;
  klinik_minutes: number;
  sessions_per_week: number;
};

export default function PlanScreen({ navigation }: Props) {
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"auto" | "builder">("auto");
  const [edits, setEdits] = useState<BuilderEdits | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    getPlan()
      .then((p) => {
        if (p) {
          setPlan(p);
          setEdits({
            temel_minutes: p.temel_minutes,
            klinik_minutes: p.klinik_minutes,
            sessions_per_week: p.sessions_per_week,
          });
        } else {
          setError("Plan bulunamadı. Önce kurulumu tamamla.");
        }
      })
      .catch(() => setError("Plan yüklenemedi. Bağlantıyı kontrol et."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function adjust(key: keyof BuilderEdits, delta: number) {
    setEdits((prev) => {
      if (!prev) return prev;
      let next = prev[key] + delta;
      if (key === "sessions_per_week") next = Math.min(7, Math.max(4, next));
      else next = Math.min(300, Math.max(30, next));
      return { ...prev, [key]: next };
    });
  }

  async function save() {
    if (!edits) return;
    setSaving(true);
    try {
      const updated = await updatePlan(edits);
      setPlan(updated);
      setMode("auto");
    } catch {
      setError("Kayıt başarısız. Bağlantıyı kontrol et.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  if (error || !plan || !edits) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{error ?? "Plan bulunamadı."}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={load}>
          <Text style={styles.retryText}>Tekrar dene</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Builder mode previews edits live without saving
  const display: StudyPlan =
    mode === "builder"
      ? { ...plan, ...edits }
      : plan;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Mode toggle */}
      <View style={styles.toggle}>
        <TouchableOpacity
          style={[styles.toggleBtn, mode === "auto" && styles.toggleBtnActive]}
          onPress={() => setMode("auto")}
          activeOpacity={0.8}
        >
          <Text style={[styles.toggleText, mode === "auto" && styles.toggleTextActive]}>
            Otomatik Plan
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.toggleBtn, mode === "builder" && styles.toggleBtnActive]}
          onPress={() => setMode("builder")}
          activeOpacity={0.8}
        >
          <Text style={[styles.toggleText, mode === "builder" && styles.toggleTextActive]}>
            Kendi Planım
          </Text>
        </TouchableOpacity>
      </View>

      {/* Summary line */}
      <Text style={styles.summary}>
        Haftada {display.sessions_per_week} gün · Günde {display.hours_per_day} saat
      </Text>

      {/* Builder controls — shown only in builder mode */}
      {mode === "builder" && (
        <View style={styles.builderBox}>
          <BuilderRow
            label="Temel"
            value={edits.temel_minutes}
            unit="dk/gün"
            step={15}
            min={30}
            max={300}
            onAdjust={(d) => adjust("temel_minutes", d)}
          />
          <View style={styles.builderDivider} />
          <BuilderRow
            label="Klinik"
            value={edits.klinik_minutes}
            unit="dk/gün"
            step={15}
            min={30}
            max={300}
            onAdjust={(d) => adjust("klinik_minutes", d)}
          />
          <View style={styles.builderDivider} />
          <BuilderRow
            label="Günler/hafta"
            value={edits.sessions_per_week}
            unit="gün"
            step={1}
            min={4}
            max={7}
            onAdjust={(d) => adjust("sessions_per_week", d)}
          />
          <TouchableOpacity
            style={styles.saveBtn}
            onPress={save}
            disabled={saving}
            activeOpacity={0.85}
          >
            {saving ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text style={styles.saveBtnText}>Kaydet</Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* Temel track */}
      <Text style={styles.trackTitle}>Temel Tıp Bilimleri</Text>
      <Text style={styles.trackSub}>{display.temel_minutes} dk/gün</Text>
      <SubjectBars
        subjects={display.temel_subjects}
        minutesPerDay={display.temel_minutes}
      />

      <View style={styles.divider} />

      {/* Klinik track */}
      <Text style={styles.trackTitle}>Klinik Tıp Bilimleri</Text>
      <Text style={styles.trackSub}>{display.klinik_minutes} dk/gün</Text>
      <SubjectBars
        subjects={display.klinik_subjects}
        minutesPerDay={display.klinik_minutes}
      />

      {/* CTA */}
      <TouchableOpacity
        style={styles.startBtn}
        onPress={() => navigation.navigate("Today")}
        activeOpacity={0.85}
      >
        <Text style={styles.startBtnText}>Çalışmaya Başla</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: COLORS.surface },
  content: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 48 },
  centered: {
    flex: 1,
    backgroundColor: COLORS.surface,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 32,
  },
  errorText: { fontSize: 15, color: COLORS.wrong, textAlign: "center" },
  retryBtn: { marginTop: 4 },
  retryText: { fontSize: 14, color: COLORS.accent, fontWeight: "500" },

  // Mode toggle
  toggle: {
    flexDirection: "row",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    overflow: "hidden",
    marginBottom: 20,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
    backgroundColor: COLORS.white,
  },
  toggleBtnActive: { backgroundColor: COLORS.primary },
  toggleText: { fontSize: 14, color: COLORS.textMuted, fontWeight: "500" },
  toggleTextActive: { color: COLORS.white },

  summary: { fontSize: 14, color: COLORS.textMuted, marginBottom: 20 },

  // Builder controls
  builderBox: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 16,
    marginBottom: 24,
    backgroundColor: COLORS.white,
    gap: 0,
  },
  builderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  builderLabel: { fontSize: 15, color: COLORS.text, fontWeight: "500" },
  builderDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.border,
    marginVertical: 10,
  },
  stepper: { flexDirection: "row", alignItems: "center", gap: 12 },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.surface,
  },
  stepBtnDisabled: { opacity: 0.35 },
  stepBtnText: { fontSize: 20, color: COLORS.text, lineHeight: 24 },
  stepValue: { fontSize: 14, color: COLORS.text, width: 80, textAlign: "center" },
  saveBtn: {
    backgroundColor: COLORS.accent,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 12,
  },
  saveBtnText: { color: COLORS.white, fontSize: 15, fontWeight: "600" },

  // Subject bars
  trackTitle: { fontSize: 16, fontWeight: "600", color: COLORS.text, marginBottom: 2 },
  trackSub: { fontSize: 13, color: COLORS.textMuted, marginBottom: 14 },
  barsContainer: { gap: 10 },
  barRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  barLabel: { fontSize: 12, color: COLORS.text, width: 130 },
  barTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    flexDirection: "row",
    backgroundColor: COLORS.border,
    overflow: "hidden",
  },
  barFill: { height: 6, backgroundColor: COLORS.primary },
  barMinutes: { fontSize: 12, color: COLORS.textMuted, width: 38, textAlign: "right" },

  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.border,
    marginVertical: 24,
  },

  // CTA
  startBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 32,
  },
  startBtnText: { color: COLORS.white, fontSize: 17, fontWeight: "600" },
});
