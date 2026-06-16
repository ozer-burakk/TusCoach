import { StyleSheet } from "react-native";

export const COLORS = {
  primary: "#1B3A6B",
  primaryLight: "#2E5496",
  accent: "#2563EB",
  correct: "#16A34A",
  wrong: "#B91C1C",
  surface: "#F5F7FA",
  border: "#E2E8F0",
  text: "#0F172A",
  textMuted: "#64748B",
  white: "#FFFFFF",
} as const;

export const BORDER_WIDTH = StyleSheet.hairlineWidth;

export const FONT_SIZE = {
  xs: 12,
  sm: 14,
  base: 16,
  lg: 18,
  xl: 20,
  "2xl": 24,
  "3xl": 28,
} as const;

export const RADIUS = {
  md: 8,
  lg: 12,
} as const;
