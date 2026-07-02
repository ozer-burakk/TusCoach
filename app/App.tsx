import "./global.css";
import React, { useEffect, useState } from "react";
import { View, ActivityIndicator } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { RootStackParamList } from "./lib/types";
import { getPlan } from "./lib/api";
import { COLORS } from "./lib/theme";
import OnboardingScreen from "./screens/onboarding";
import PlanScreen from "./screens/plan";
import TodayScreen from "./screens/today";
import SessionScreen from "./screens/session";
import ProgressScreen from "./screens/progress";
import MockExamScreen from "./screens/mockexam";

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App() {
  // Check for an existing plan to decide whether to show onboarding.
  // 404 → onboarding needed; any error → fail open to Today (core loop still works).
  const [initialRoute, setInitialRoute] = useState<keyof RootStackParamList | null>(null);

  useEffect(() => {
    getPlan()
      .then((plan) => setInitialRoute(plan ? "Today" : "Onboarding"))
      .catch(() => setInitialRoute("Today"));
  }, []);

  if (initialRoute === null) {
    return (
      <View
        style={{ flex: 1, backgroundColor: COLORS.surface, justifyContent: "center", alignItems: "center" }}
      >
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <StatusBar style="dark" />
      <Stack.Navigator
        initialRouteName={initialRoute}
        screenOptions={{
          headerStyle: { backgroundColor: COLORS.surface },
          headerTintColor: COLORS.primary,
          headerTitleStyle: { fontWeight: "600", fontSize: 17 },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: COLORS.surface },
        }}
      >
        <Stack.Screen
          name="Onboarding"
          component={OnboardingScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Plan"
          component={PlanScreen}
          options={{ title: "Planım", headerBackTitle: "Geri" }}
        />
        <Stack.Screen
          name="Today"
          component={TodayScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Session"
          component={SessionScreen}
          options={{ title: "Oturum", headerBackTitle: "Geri" }}
        />
        <Stack.Screen
          name="Progress"
          component={ProgressScreen}
          options={{ title: "İlerleme", headerBackTitle: "Geri" }}
        />
        <Stack.Screen
          name="MockExam"
          component={MockExamScreen}
          options={{ title: "Deneme Sınavı", headerBackTitle: "Geri" }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
