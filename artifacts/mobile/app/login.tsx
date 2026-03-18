import React, { useEffect, useRef } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, Animated, Dimensions, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, Feather } from "@expo/vector-icons";
import { useAuth } from "@/lib/auth";
import Colors from "@/constants/colors";

const { width } = Dimensions.get("window");

const FEATURES = [
  { icon: "trending-up", label: "Track every dollar", color: Colors.primary },
  { icon: "target", label: "Reach your goals faster", color: Colors.gold },
  { icon: "camera", label: "Scan receipts instantly", color: Colors.purple },
  { icon: "cpu", label: "AI that coaches you", color: Colors.accent },
  { icon: "tag", label: "Find hidden discounts", color: Colors.red },
];

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login, isLoading } = useAuth();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(40)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: Platform.OS !== "web" }),
      Animated.timing(slideAnim, { toValue: 0, duration: 700, useNativeDriver: Platform.OS !== "web" }),
    ]).start();

    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.06, duration: 1400, useNativeDriver: Platform.OS !== "web" }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1400, useNativeDriver: Platform.OS !== "web" }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, []);

  return (
    <View style={[styles.container, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 30 }]}>
      {/* Background orbs */}
      <View style={styles.orb1} />
      <View style={styles.orb2} />

      <Animated.View style={[styles.content, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
        {/* Logo */}
        <View style={styles.logoWrap}>
          <Animated.View style={[styles.logoCircle, { transform: [{ scale: pulseAnim }] }]}>
            <Ionicons name="sparkles" size={36} color={Colors.background} />
          </Animated.View>
          <View style={styles.logoRing} />
        </View>

        {/* Headline */}
        <View style={styles.headlineBlock}>
          <Text style={styles.brand}>SmartMoney</Text>
          <Text style={styles.tagline}>Your AI-powered{"\n"}financial coach</Text>
          <Text style={styles.sub}>Take control of your finances with real-time insights, smart budgeting, and an AI that knows your goals.</Text>
        </View>

        {/* Feature pills */}
        <View style={styles.features}>
          {FEATURES.map((f, i) => (
            <View key={i} style={[styles.featurePill, { borderColor: `${f.color}40` }]}>
              <View style={[styles.featureIcon, { backgroundColor: `${f.color}20` }]}>
                <Feather name={f.icon as any} size={13} color={f.color} />
              </View>
              <Text style={styles.featureLabel}>{f.label}</Text>
            </View>
          ))}
        </View>

        {/* Sign in button */}
        <View style={styles.ctaBlock}>
          <TouchableOpacity
            style={styles.signInBtn}
            onPress={login}
            disabled={isLoading}
            activeOpacity={0.85}
          >
            <Ionicons name="logo-google" size={20} color={Colors.background} />
            <Text style={styles.signInText}>
              {isLoading ? "Connecting…" : "Continue with Replit"}
            </Text>
            <Feather name="arrow-right" size={18} color={Colors.background} />
          </TouchableOpacity>

          <Text style={styles.legal}>
            By continuing, you agree to our Terms of Service and Privacy Policy. Your financial data is encrypted and never sold.
          </Text>
        </View>

        {/* Trust badges */}
        <View style={styles.badges}>
          {[
            { icon: "lock", label: "256-bit encryption" },
            { icon: "shield", label: "GDPR compliant" },
            { icon: "eye-off", label: "No data selling" },
          ].map((b, i) => (
            <View key={i} style={styles.badge}>
              <Feather name={b.icon as any} size={11} color={Colors.textSecondary} />
              <Text style={styles.badgeText}>{b.label}</Text>
            </View>
          ))}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  orb1: {
    position: "absolute", top: -80, right: -80,
    width: 280, height: 280, borderRadius: 140,
    backgroundColor: `${Colors.primary}15`,
  },
  orb2: {
    position: "absolute", bottom: 0, left: -60,
    width: 200, height: 200, borderRadius: 100,
    backgroundColor: `${Colors.purple}12`,
  },
  content: { width: "100%", paddingHorizontal: 28, alignItems: "center", gap: 28 },

  logoWrap: { alignItems: "center", justifyContent: "center", width: 100, height: 100 },
  logoCircle: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: Colors.primary,
    alignItems: "center", justifyContent: "center",
    zIndex: 1,
  },
  logoRing: {
    position: "absolute",
    width: 96, height: 96, borderRadius: 48,
    borderWidth: 2, borderColor: `${Colors.primary}40`,
  },

  headlineBlock: { alignItems: "center", gap: 10 },
  brand: { fontFamily: "Inter_700Bold", fontSize: 28, color: Colors.primary, letterSpacing: -0.5 },
  tagline: { fontFamily: "Inter_700Bold", fontSize: 32, color: Colors.text, textAlign: "center", lineHeight: 40, letterSpacing: -0.5 },
  sub: { fontFamily: "Inter_400Regular", fontSize: 15, color: Colors.textSecondary, textAlign: "center", lineHeight: 22, maxWidth: 300 },

  features: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center", maxWidth: width - 56 },
  featurePill: {
    flexDirection: "row", alignItems: "center", gap: 6,
    borderWidth: 1, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 7,
    backgroundColor: Colors.card,
  },
  featureIcon: { width: 24, height: 24, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  featureLabel: { fontFamily: "Inter_500Medium", fontSize: 12, color: Colors.text },

  ctaBlock: { width: "100%", gap: 14 },
  signInBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10,
    backgroundColor: Colors.primary, borderRadius: 16,
    paddingVertical: 17, paddingHorizontal: 28,
  },
  signInText: { fontFamily: "Inter_700Bold", fontSize: 16, color: Colors.background, flex: 1, textAlign: "center" },
  legal: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.textMuted, textAlign: "center", lineHeight: 16 },

  badges: { flexDirection: "row", gap: 16 },
  badge: { flexDirection: "row", alignItems: "center", gap: 4 },
  badgeText: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.textSecondary },
});
