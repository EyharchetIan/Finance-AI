import React, { useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  FlatList,
  Dimensions,
  Animated,
  Platform,
  KeyboardAvoidingView,
  ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather, Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import Colors from "@/constants/colors";

const { width } = Dimensions.get("window");

const TUTORIAL_DONE_KEY = "smartmoney_tutorial_v1";

function setTutorialDone() {
  try {
    if (Platform.OS === "web") {
      localStorage.setItem(TUTORIAL_DONE_KEY, "1");
    } else {
      const SecureStore = require("expo-secure-store");
      SecureStore.setItemAsync(TUTORIAL_DONE_KEY, "1");
    }
  } catch {}
}

export async function isTutorialDone(): Promise<boolean> {
  try {
    if (Platform.OS === "web") {
      return localStorage.getItem(TUTORIAL_DONE_KEY) === "1";
    } else {
      const SecureStore = require("expo-secure-store");
      const val = await SecureStore.getItemAsync(TUTORIAL_DONE_KEY);
      return val === "1";
    }
  } catch {
    return false;
  }
}

const SLIDES = [
  {
    id: "name",
    emoji: "👋",
    title: "First, what's your name?",
    subtitle: "We'll personalize your experience just for you.",
    color: Colors.primary,
    isNameStep: true,
  },
  {
    id: "dashboard",
    emoji: "📊",
    title: "Your money at a glance",
    subtitle:
      "The dashboard shows your total balance, monthly spending, financial health score, and savings goals — all in one place.",
    color: "#00D4A0",
    feature: { icon: "bar-chart-2", label: "Live balance & spending" },
    isNameStep: false,
  },
  {
    id: "ai",
    emoji: "🤖",
    title: "Meet your AI financial coach",
    subtitle:
      "Powered by GPT, your AI coach answers finance questions, gives personalized advice, and helps you make smarter money decisions.",
    color: "#A78BFA",
    feature: { icon: "message-circle", label: "Chat with AI anytime" },
    isNameStep: false,
  },
  {
    id: "scanner",
    emoji: "📸",
    title: "Scan receipts instantly",
    subtitle:
      "Point your camera at any receipt and AI reads it automatically — merchant, total, items — and logs it to your expenses.",
    color: "#38BDF8",
    feature: { icon: "camera", label: "Auto-add from photos" },
    isNameStep: false,
  },
  {
    id: "goals",
    emoji: "🎯",
    title: "Save for what matters",
    subtitle:
      "Set savings goals for anything — a vacation, new car, emergency fund — and track your progress with weekly targets.",
    color: "#F59E0B",
    feature: { icon: "target", label: "Goals with progress tracking" },
    isNameStep: false,
  },
  {
    id: "deals",
    emoji: "💸",
    title: "Find hidden discounts",
    subtitle:
      "AI analyzes your spending habits and location to find real cashback offers, loyalty programs, and deals tailored to you.",
    color: "#E879F9",
    feature: { icon: "tag", label: "Personalized savings deals" },
    isNameStep: false,
  },
  {
    id: "done",
    emoji: "🚀",
    title: "You're all set!",
    subtitle:
      "Your financial journey starts now. Track every dollar, grow your savings, and let AI guide you to financial freedom.",
    color: Colors.primary,
    isNameStep: false,
    isFinal: true,
  },
];

export default function WelcomeTutorial() {
  const insets = useSafeAreaInsets();
  const { user, token } = useAuth();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [preferredName, setPreferredName] = useState(user?.firstName ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const flatListRef = useRef<FlatList>(null);
  const scrollX = useRef(new Animated.Value(0)).current;

  const goNext = useCallback(async () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const slide = SLIDES[currentIndex];

    if (slide.isNameStep && preferredName.trim()) {
      try {
        setIsSaving(true);
        await api.profile.save(
          { preferredName: preferredName.trim() },
          token
        );
      } catch {}
      finally {
        setIsSaving(false);
      }
    }

    if (currentIndex < SLIDES.length - 1) {
      const next = currentIndex + 1;
      flatListRef.current?.scrollToIndex({ index: next, animated: true });
      setCurrentIndex(next);
    } else {
      finish();
    }
  }, [currentIndex, preferredName, token]);

  function finish() {
    setTutorialDone();
    router.replace("/(tabs)");
  }

  function skip() {
    setTutorialDone();
    router.replace("/(tabs)");
  }

  const slide = SLIDES[currentIndex];
  const isLast = currentIndex === SLIDES.length - 1;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={{ flex: 1 }} />
        {!isLast && (
          <TouchableOpacity onPress={skip} style={styles.skipBtn}>
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        ref={flatListRef}
        data={SLIDES}
        horizontal
        pagingEnabled
        scrollEnabled={false}
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.id}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { x: scrollX } } }],
          { useNativeDriver: false }
        )}
        renderItem={({ item }) => (
          <SlideView slide={item} preferredName={preferredName} setPreferredName={setPreferredName} />
        )}
      />

      <View style={[styles.footer, { paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.dotsRow}>
          {SLIDES.map((_, i) => {
            const isActive = i === currentIndex;
            return (
              <View
                key={i}
                style={[
                  styles.dot,
                  isActive && { backgroundColor: slide.color ?? Colors.primary, width: 24 },
                ]}
              />
            );
          })}
        </View>

        <TouchableOpacity
          style={[styles.nextBtn, { backgroundColor: slide.color ?? Colors.primary }]}
          onPress={goNext}
          activeOpacity={0.85}
          disabled={isSaving}
        >
          {isLast ? (
            <Text style={styles.nextText}>Let's Go! 🚀</Text>
          ) : (
            <View style={styles.nextInner}>
              <Text style={styles.nextText}>
                {currentIndex === 0 && preferredName.trim() ? `Continue, ${preferredName.trim().split(" ")[0]}!` : "Next"}
              </Text>
              <Feather name="arrow-right" size={18} color="#000" style={{ marginLeft: 6 }} />
            </View>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

function SlideView({
  slide,
  preferredName,
  setPreferredName,
}: {
  slide: (typeof SLIDES)[0];
  preferredName: string;
  setPreferredName: (v: string) => void;
}) {
  return (
    <KeyboardAvoidingView
      style={{ width }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={styles.slideContent}
        keyboardShouldPersistTaps="handled"
        scrollEnabled={false}
      >
        <View style={[styles.emojiCircle, { backgroundColor: `${slide.color}22` }]}>
          <Text style={styles.emoji}>{slide.emoji}</Text>
        </View>

        <Text style={styles.slideTitle}>{slide.title}</Text>
        <Text style={styles.slideSubtitle}>{slide.subtitle}</Text>

        {slide.isNameStep && (
          <View style={styles.nameInputWrap}>
            <TextInput
              style={styles.nameInput}
              placeholder="Your preferred name..."
              placeholderTextColor={Colors.textMuted}
              value={preferredName}
              onChangeText={setPreferredName}
              autoFocus
              returnKeyType="done"
              maxLength={40}
            />
          </View>
        )}

        {(slide as any).feature && (
          <View style={[styles.featurePill, { borderColor: `${slide.color}55` }]}>
            <Feather name={(slide as any).feature.icon} size={16} color={slide.color} />
            <Text style={[styles.featureLabel, { color: slide.color }]}>
              {(slide as any).feature.label}
            </Text>
          </View>
        )}

        {(slide as any).isFinal && (
          <View style={styles.finalBadges}>
            {[
              { icon: "shield", label: "256-bit encryption" },
              { icon: "lock", label: "Private & secure" },
              { icon: "zap", label: "AI-powered" },
            ].map((b) => (
              <View key={b.label} style={styles.finalBadge}>
                <Feather name={b.icon as any} size={14} color={Colors.primary} />
                <Text style={styles.finalBadgeText}>{b.label}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  skipBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Colors.card,
  },
  skipText: {
    color: Colors.textMuted,
    fontFamily: "Inter_500Medium",
    fontSize: 14,
  },
  slideContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 36,
    paddingVertical: 40,
  },
  emojiCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 32,
  },
  emoji: {
    fontSize: 56,
  },
  slideTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 26,
    color: Colors.text,
    textAlign: "center",
    marginBottom: 16,
    lineHeight: 34,
  },
  slideSubtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 16,
    color: Colors.textSecondary,
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 32,
  },
  nameInputWrap: {
    width: "100%",
    marginTop: 4,
    marginBottom: 8,
  },
  nameInput: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 18,
    fontFamily: "Inter_500Medium",
    fontSize: 18,
    color: Colors.text,
    borderWidth: 1.5,
    borderColor: Colors.border,
    textAlign: "center",
  },
  featurePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 30,
    borderWidth: 1.5,
    backgroundColor: Colors.card,
    marginTop: 8,
  },
  featureLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
  },
  finalBadges: {
    flexDirection: "row",
    gap: 12,
    flexWrap: "wrap",
    justifyContent: "center",
    marginTop: 8,
  },
  finalBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: `${Colors.primary}15`,
  },
  finalBadgeText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: Colors.primary,
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 16,
    gap: 20,
  },
  dotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.border,
  },
  nextBtn: {
    borderRadius: 18,
    paddingVertical: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  nextInner: {
    flexDirection: "row",
    alignItems: "center",
  },
  nextText: {
    fontFamily: "Inter_700Bold",
    fontSize: 17,
    color: Colors.background,
  },
});
