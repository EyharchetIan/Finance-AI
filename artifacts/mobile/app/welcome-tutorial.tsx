import React, { useState, useRef, useCallback } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  FlatList, Dimensions, Platform, KeyboardAvoidingView, ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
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

const INTERESTS = [
  { key: "track_spending", label: "Track my spending", emoji: "📉" },
  { key: "save_goals", label: "Build savings goals", emoji: "🎯" },
  { key: "manage_cards", label: "Manage my cards", emoji: "💳" },
  { key: "reduce_debt", label: "Reduce debt", emoji: "💰" },
  { key: "ai_advice", label: "Get AI financial advice", emoji: "🤖" },
  { key: "find_deals", label: "Find deals & discounts", emoji: "💸" },
  { key: "build_wealth", label: "Build wealth", emoji: "📈" },
  { key: "budget", label: "Budget better", emoji: "📊" },
];

const FEATURE_SLIDES = [
  {
    id: "dashboard",
    emoji: "📊",
    title: "Your money at a glance",
    subtitle: "See your balance, spending, financial health score, and goals all in one beautiful dashboard.",
    color: "#00D4A0",
    featureIcon: "bar-chart-2",
    featureLabel: "Live balance & spending",
  },
  {
    id: "ai",
    emoji: "🤖",
    title: "Meet your AI financial coach",
    subtitle: "Powered by GPT, your coach answers questions, gives personalized advice, and helps you make smarter decisions.",
    color: "#A78BFA",
    featureIcon: "message-circle",
    featureLabel: "Chat with AI anytime",
  },
  {
    id: "cards",
    emoji: "💳",
    title: "Smart card tracking",
    subtitle: "Add every card you own — credit or debit. Each card has its own spending cycle, reset date, and payment reminders.",
    color: "#38BDF8",
    featureIcon: "credit-card",
    featureLabel: "Per-card spending profiles",
  },
  {
    id: "scanner",
    emoji: "📸",
    title: "Scan receipts instantly",
    subtitle: "Point your camera at any receipt and AI reads it — merchant, total, items — and logs it to your expenses.",
    color: "#F59E0B",
    featureIcon: "camera",
    featureLabel: "Auto-add from photos",
  },
  {
    id: "goals",
    emoji: "🎯",
    title: "Save for what matters",
    subtitle: "Set goals for anything — a vacation, car, emergency fund — and track progress with weekly targets.",
    color: "#10B981",
    featureIcon: "target",
    featureLabel: "Goals with progress tracking",
  },
  {
    id: "done",
    emoji: "🚀",
    title: "You're all set!",
    subtitle: "Your financial journey starts now. Track every dollar, grow savings, and let AI guide you to freedom.",
    color: Colors.primary,
    isFinal: true,
  },
];

type SlideData =
  | { id: "name"; isNameStep: true; color: string }
  | { id: "interests"; isInterestsStep: true; color: string }
  | { id: string; emoji: string; title: string; subtitle: string; color: string; featureIcon?: string; featureLabel?: string; isFinal?: boolean };

const SLIDES: SlideData[] = [
  { id: "name", isNameStep: true, color: Colors.primary },
  { id: "interests", isInterestsStep: true, color: "#6366F1" },
  ...FEATURE_SLIDES,
];

export default function WelcomeTutorial() {
  const insets = useSafeAreaInsets();
  const { user, token } = useAuth();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [preferredName, setPreferredName] = useState(user?.firstName ?? "");
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  const slide = SLIDES[currentIndex];
  const isLast = currentIndex === SLIDES.length - 1;
  const isName = (slide as any).isNameStep;
  const isInterests = (slide as any).isInterestsStep;

  const goNext = useCallback(async () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    if (isName && preferredName.trim()) {
      try {
        setIsSaving(true);
        await api.profile.save({ preferredName: preferredName.trim() }, token);
      } catch {} finally { setIsSaving(false); }
    }

    if (isInterests && selectedInterests.length > 0) {
      try {
        await api.profile.save({ interests: selectedInterests.join(",") }, token);
      } catch {}
    }

    if (isLast) { finish(); return; }

    const next = currentIndex + 1;
    flatListRef.current?.scrollToIndex({ index: next, animated: true });
    setCurrentIndex(next);
  }, [currentIndex, preferredName, selectedInterests, token, isLast, isName, isInterests]);

  function finish() {
    setTutorialDone();
    router.replace("/(tabs)");
  }

  function skip() {
    setTutorialDone();
    router.replace("/(tabs)");
  }

  function toggleInterest(key: string) {
    if (Platform.OS !== "web") Haptics.selectionAsync();
    setSelectedInterests(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  }

  const nextLabel = isLast
    ? "Let's Go! 🚀"
    : isName && preferredName.trim()
    ? `Continue, ${preferredName.trim().split(" ")[0]}!`
    : isInterests
    ? selectedInterests.length > 0 ? `Continue (${selectedInterests.length} selected)` : "Skip for now"
    : "Next";

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={{ flex: 1 }} />
        {!isLast && (
          <TouchableOpacity onPress={skip} style={styles.skipBtn}>
            <Text style={styles.skipText}>Skip all</Text>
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
        renderItem={({ item }) => {
          if ((item as any).isNameStep) {
            return (
              <NameSlide preferredName={preferredName} setPreferredName={setPreferredName} />
            );
          }
          if ((item as any).isInterestsStep) {
            return (
              <InterestsSlide selectedInterests={selectedInterests} onToggle={toggleInterest} />
            );
          }
          return <FeatureSlide slide={item as any} />;
        }}
      />

      <View style={[styles.footer, { paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.dotsRow}>
          {SLIDES.map((_, i) => (
            <View key={i} style={[styles.dot, i === currentIndex && { backgroundColor: slide.color, width: 24 }]} />
          ))}
        </View>

        <TouchableOpacity
          style={[styles.nextBtn, { backgroundColor: slide.color }, isSaving && { opacity: 0.6 }]}
          onPress={goNext}
          activeOpacity={0.85}
          disabled={isSaving}
        >
          <View style={styles.nextInner}>
            <Text style={styles.nextText}>{isSaving ? "Saving..." : nextLabel}</Text>
            {!isLast && <Feather name="arrow-right" size={18} color="#000" style={{ marginLeft: 6 }} />}
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function NameSlide({ preferredName, setPreferredName }: { preferredName: string; setPreferredName: (v: string) => void }) {
  return (
    <KeyboardAvoidingView style={{ width }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView contentContainerStyle={styles.slideContent} keyboardShouldPersistTaps="handled" scrollEnabled={false}>
        <View style={[styles.emojiCircle, { backgroundColor: `${Colors.primary}22` }]}>
          <Text style={styles.emoji}>👋</Text>
        </View>
        <Text style={styles.slideTitle}>First, what's your name?</Text>
        <Text style={styles.slideSubtitle}>We'll personalize your SmartMoney experience just for you.</Text>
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
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function InterestsSlide({ selectedInterests, onToggle }: { selectedInterests: string[]; onToggle: (key: string) => void }) {
  return (
    <ScrollView style={{ width }} contentContainerStyle={styles.interestsContent}>
      <View style={[styles.emojiCircle, { backgroundColor: "#6366F122", alignSelf: "center" }]}>
        <Text style={styles.emoji}>🎯</Text>
      </View>
      <Text style={[styles.slideTitle, { textAlign: "center" }]}>What do you want to do?</Text>
      <Text style={[styles.slideSubtitle, { textAlign: "center" }]}>Pick everything that interests you — we'll tailor your experience.</Text>
      <View style={styles.interestGrid}>
        {INTERESTS.map(item => {
          const active = selectedInterests.includes(item.key);
          return (
            <TouchableOpacity
              key={item.key}
              style={[styles.interestChip, active && { backgroundColor: `${Colors.primary}20`, borderColor: Colors.primary }]}
              onPress={() => onToggle(item.key)}
              activeOpacity={0.7}
            >
              <Text style={{ fontSize: 20 }}>{item.emoji}</Text>
              <Text style={[styles.interestLabel, active && { color: Colors.primary }]}>{item.label}</Text>
              {active && <Feather name="check" size={14} color={Colors.primary} />}
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
}

function FeatureSlide({ slide }: { slide: any }) {
  return (
    <ScrollView style={{ width }} contentContainerStyle={styles.slideContent} scrollEnabled={false}>
      <View style={[styles.emojiCircle, { backgroundColor: `${slide.color}22` }]}>
        <Text style={styles.emoji}>{slide.emoji}</Text>
      </View>
      <Text style={styles.slideTitle}>{slide.title}</Text>
      <Text style={styles.slideSubtitle}>{slide.subtitle}</Text>

      {slide.featureIcon && (
        <View style={[styles.featurePill, { borderColor: `${slide.color}55` }]}>
          <Feather name={slide.featureIcon} size={16} color={slide.color} />
          <Text style={[styles.featureLabel, { color: slide.color }]}>{slide.featureLabel}</Text>
        </View>
      )}

      {slide.isFinal && (
        <View style={styles.finalBadges}>
          {[
            { icon: "shield", label: "256-bit encryption" },
            { icon: "lock", label: "Private & secure" },
            { icon: "zap", label: "AI-powered" },
          ].map(b => (
            <View key={b.label} style={styles.finalBadge}>
              <Feather name={b.icon as any} size={14} color={Colors.primary} />
              <Text style={styles.finalBadgeText}>{b.label}</Text>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingVertical: 12 },
  skipBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: Colors.card },
  skipText: { color: Colors.textMuted, fontFamily: "Inter_500Medium", fontSize: 14 },
  slideContent: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 36, paddingVertical: 32, minHeight: 420 },
  interestsContent: { paddingHorizontal: 24, paddingVertical: 24 },
  emojiCircle: { width: 110, height: 110, borderRadius: 55, alignItems: "center", justifyContent: "center", marginBottom: 28 },
  emoji: { fontSize: 52 },
  slideTitle: { fontFamily: "Inter_700Bold", fontSize: 26, color: Colors.text, textAlign: "center", marginBottom: 14, lineHeight: 34 },
  slideSubtitle: { fontFamily: "Inter_400Regular", fontSize: 15, color: Colors.textSecondary, textAlign: "center", lineHeight: 24, marginBottom: 28 },
  nameInputWrap: { width: "100%", marginTop: 4 },
  nameInput: { backgroundColor: Colors.card, borderRadius: 16, paddingHorizontal: 20, paddingVertical: 18, fontFamily: "Inter_500Medium", fontSize: 18, color: Colors.text, borderWidth: 1.5, borderColor: Colors.border, textAlign: "center" },
  featurePill: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 30, borderWidth: 1.5, backgroundColor: Colors.card, marginTop: 8 },
  featureLabel: { fontFamily: "Inter_600SemiBold", fontSize: 14 },
  finalBadges: { flexDirection: "row", gap: 10, flexWrap: "wrap", justifyContent: "center", marginTop: 8 },
  finalBadge: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: `${Colors.primary}15` },
  finalBadgeText: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.primary },
  interestGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 8 },
  interestChip: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 16, backgroundColor: Colors.card, borderWidth: 1.5, borderColor: Colors.border, minWidth: "45%" },
  interestLabel: { flex: 1, fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.text },
  footer: { paddingHorizontal: 24, paddingTop: 16, gap: 16 },
  dotsRow: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.border },
  nextBtn: { borderRadius: 18, paddingVertical: 18, alignItems: "center", justifyContent: "center" },
  nextInner: { flexDirection: "row", alignItems: "center" },
  nextText: { fontFamily: "Inter_700Bold", fontSize: 17, color: Colors.background },
});
