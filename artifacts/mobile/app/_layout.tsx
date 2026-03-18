import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { QueryClientProvider } from "@tanstack/react-query";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { View, ActivityIndicator } from "react-native";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AuthProvider, useAuth } from "@/lib/auth";
import { FinanceProvider } from "@/context/FinanceContext";
import { LanguageProvider } from "@/context/LanguageContext";
import { BackgroundProvider } from "@/context/BackgroundContext";
import { queryClient } from "@/lib/query-client";
import { isTutorialDone } from "@/app/welcome-tutorial";
import Colors from "@/constants/colors";

SplashScreen.preventAutoHideAsync();

function AuthRedirect() {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    if (isLoading) return;

    const inLogin = segments[0] === "login";
    const inTutorial = segments[0] === "welcome-tutorial";

    if (!isAuthenticated) {
      if (!inLogin) router.replace("/login");
      return;
    }

    // Check tutorial status fresh on each navigation change
    isTutorialDone().then((done) => {
      if (!done && !inTutorial) {
        router.replace("/welcome-tutorial");
      } else if (done && (inLogin || inTutorial)) {
        router.replace("/(tabs)");
      }
    });
  }, [isAuthenticated, isLoading, segments]);

  return null;
}

function AppShell() {
  const { isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.background, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={Colors.primary} size="large" />
      </View>
    );
  }

  return (
    <FinanceProvider>
      <AuthRedirect />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="login" options={{ headerShown: false, animation: "fade" }} />
        <Stack.Screen name="welcome-tutorial" options={{ headerShown: false, animation: "fade" }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, animation: "slide_from_bottom" }} />
        <Stack.Screen name="add-transaction" options={{ headerShown: false, presentation: "modal" }} />
        <Stack.Screen name="purchase-evaluator" options={{ headerShown: false, presentation: "modal" }} />
        <Stack.Screen name="subscriptions" options={{ headerShown: false, presentation: "modal" }} />
        <Stack.Screen name="budget" options={{ headerShown: false, presentation: "modal" }} />
        <Stack.Screen name="ai-assistant" options={{ headerShown: false, presentation: "modal", animation: "slide_from_bottom" }} />
        <Stack.Screen name="monthly-payments" options={{ headerShown: false, presentation: "modal" }} />
        <Stack.Screen name="receipt-scanner" options={{ headerShown: false, presentation: "modal" }} />
        <Stack.Screen name="discounts" options={{ headerShown: false, presentation: "modal" }} />
        <Stack.Screen name="cards" options={{ headerShown: false, animation: "slide_from_right" }} />
        <Stack.Screen name="add-card" options={{ headerShown: false, presentation: "modal" }} />
        <Stack.Screen name="what-if" options={{ headerShown: false, animation: "slide_from_right" }} />
        <Stack.Screen name="achievements" options={{ headerShown: false, animation: "slide_from_right" }} />
        <Stack.Screen name="control-hub" options={{ headerShown: false, animation: "slide_from_right" }} />
        <Stack.Screen name="group" options={{ headerShown: false, animation: "slide_from_right" }} />
      </Stack>
    </FinanceProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <KeyboardProvider>
              <StatusBar style="light" />
              <BackgroundProvider>
                <LanguageProvider>
                  <AuthProvider>
                    <AppShell />
                  </AuthProvider>
                </LanguageProvider>
              </BackgroundProvider>
            </KeyboardProvider>
          </GestureHandlerRootView>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
