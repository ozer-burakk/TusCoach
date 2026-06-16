import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { COLORS } from "../lib/theme";

// Deferred to M3 — mastery progress bars and weak-spot display
export default function ProgressScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>İlerleme (M3)</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  text: {
    color: COLORS.textMuted,
    fontSize: 16,
  },
});
