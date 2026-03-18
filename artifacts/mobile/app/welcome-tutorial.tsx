import React, { useState, useRef, useCallback } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  ScrollView, Platform, KeyboardAvoidingView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import Colors from "@/constants/colors";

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

const REFERRAL_OPTIONS = [
  { key: "instagram", label: "Instagram", emoji: "📸" },
  { key: "tiktok", label: "TikTok", emoji: "🎵" },
  { key: "youtube", label: "YouTube", emoji: "▶️" },
  { key: "google", label: "Google search", emoji: "🔍" },
  { key: "friend", label: "Friend or family", emoji: "👥" },
  { key: "other", label: "Other", emoji: "✨" },
];

const OCCUPATION_OPTIONS = [
  { key: "student", label: "Student", emoji: "🎓" },
  { key: "employee", label: "Employee", emoji: "💼" },
  { key: "self_employed", label: "Self-employed", emoji: "🧑‍💻" },
  { key: "business_owner", label: "Business owner", emoji: "🏢" },
  { key: "unemployed", label: "Unemployed", emoji: "🌱" },
  { key: "other", label: "Other", emoji: "✨" },
];

const GOAL_OPTIONS = [
  { key: "track_expenses", label: "Track expenses", emoji: "📉" },
  { key: "manage_budget", label: "Manage a budget", emoji: "📊" },
  { key: "save_money", label: "Save money", emoji: "🐷" },
  { key: "invest", label: "Invest", emoji: "📈" },
  { key: "financial_habits", label: "Improve financial habits", emoji: "🎯" },
  { key: "other", label: "Other", emoji: "✨" },
];

type Step = "name" | "referral" | "occupation" | "goals";
const STEPS: Step[] = ["name", "referral", "occupation", "goals"];

export default function WelcomeTutorial() {
  const insets = useSafeAreaInsets();
  const { user, token } = useAuth();

  const [stepIndex, setStepIndex] = useState(0);
  const [preferredName, setPreferredName] = useState(user?.firstName ?? "");
  const [referralSource, setReferralSource] = useState<string | null>(null);
  const [occupation, setOccupation] = useState<string | null>(null);
  const [goals, setGoals] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const step = STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === STEPS.length - 1;
  const firstName = preferredName.trim().split(" ")[0];

  function haptic() {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }

  function selectHaptic() {
    if (Platform.OS !== "web") Haptics.selectionAsync();
  }

  const advance = useCallback(async (save = true) => {
    haptic();

    if (save) {
      setIsSaving(true);
      try {
        const updates: Record<string, string> = {};
        if (step === "name" && preferredName.trim()) updates.preferredName = preferredName.trim();
        if (step === "referral" && referralSource) updates.referralSource = referralSource;
        if (step === "occupation" && occupation) updates.occupation = occupation;
        if (step === "goals" && goals.length > 0) updates.interests = goals.join(",");
        if (Object.keys(updates).length > 0) {
          await api.profile.save(updates, token);
        }
      } catch {} finally { setIsSaving(false); }
    }

    if (isLast) { finish(); return; }
    setStepIndex(i => i + 1);
  }, [step, preferredName, referralSource, occupation, goals, token, isLast]);

  function skip() { advance(false); }

  function finish() {
    setTutorialDone();
    router.replace("/(tabs)");
  }

  function skipAll() {
    setTutorialDone();
    router.replace("/(tabs)");
  }

  const progressPct = ((stepIndex) / (STEPS.length)) * 100;
  const canContinue =
    step === "name" ? preferredName.trim().length > 0 :
    step === "referral" ? !!referralSource :
    step === "occupation" ? !!occupation :
    step === "goals" ? goals.length > 0 :
    false;

  const ctaLabel = isSaving ? "Saving..." :
    isLast ? (canContinue ? "Let's go! 🚀" : "Skip & start") :
    (canContinue ? "Continue" : "Skip for now");

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>

      {/* Header */}
      <View style={styles.header}>
        {!isFirst && (
          <TouchableOpacity onPress={() => setStepIndex(i => Math.max(0, i - 1))} style={styles.backBtn}>
            <Feather name="arrow-left" size={20} color={Colors.textSecondary} />
          </TouchableOpacity>
        )}
        <View style={{ flex: 1 }} />
        <TouchableOpacity onPress={skipAll} style={styles.skipAllBtn}>
          <Text style={styles.skipAllText}>Skip all</Text>
        </TouchableOpacity>
      </View>

      {/* Progress bar */}
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progressPct}%` as any }]} />
      </View>

      {/* Step counter */}
      <Text style={styles.stepCounter}>{stepIndex + 1} of {STEPS.length}</Text>

      {/* Slide content */}
      <View style={{ flex: 1 }}>
        {step === "name" && (
          <NameStep preferredName={preferredName} setPreferredName={setPreferredName} />
        )}
        {step === "referral" && (
          <ChoiceStep
            emoji="📣"
            title="How did you find us?"
            subtitle="Help us understand where our community comes from."
            options={REFERRAL_OPTIONS}
            selected={referralSource}
            onSelect={(k) => { selectHaptic(); setReferralSource(k); }}
          />
        )}
        {step === "occupation" && (
          <ChoiceStep
            emoji="💼"
            title="What do you do for a living?"
            subtitle="We'll tailor your SmartMoney experience to your lifestyle."
            options={OCCUPATION_OPTIONS}
            selected={occupation}
            onSelect={(k) => { selectHaptic(); setOccupation(k); }}
          />
        )}
        {step === "goals" && (
          <MultiChoiceStep
            emoji="🎯"
            title="Why would you use SmartMoney?"
            subtitle="Pick as many as you like — we'll personalise your dashboard."
            options={GOAL_OPTIONS}
            selected={goals}
            onToggle={(k) => {
              selectHaptic();
              setGoals(prev => prev.includes(k) ? prev.filter(g => g !== k) : [...prev, k]);
            }}
            firstName={firstName}
          />
        )}
      </View>

      {/* Footer CTA */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 24 }]}>
        <TouchableOpacity
          style={[styles.ctaBtn, isSaving && { opacity: 0.6 }]}
          onPress={() => advance(true)}
          disabled={isSaving}
          activeOpacity={0.85}
        >
          <Text style={styles.ctaText}>{ctaLabel}</Text>
          {!isLast && !isSaving && <Feather name="arrow-right" size={18} color={Colors.background} style={{ marginLeft: 6 }} />}
        </TouchableOpacity>
      </View>
    </View>
  );
}

function NameStep({ preferredName, setPreferredName }: { preferredName: string; setPreferredName: (v: string) => void }) {
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView contentContainerStyle={styles.slideContent} keyboardShouldPersistTaps="handled">
        <View style={[styles.emojiCircle, { backgroundColor: `${Colors.primary}20` }]}>
          <Text style={styles.emojiLarge}>👋</Text>
        </View>
        <Text style={styles.slideTitle}>First, what's your name?</Text>
        <Text style={styles.slideSubtitle}>We'll personalise your SmartMoney experience just for you.</Text>
        <TextInput
          style={styles.nameInput}
          placeholder="Your preferred name..."
          placeholderTextColor={Colors.textMuted}
          value={preferredName}
          onChangeText={setPreferredName}
          autoFocus
          returnKeyType="done"
          maxLength={40}
          autoCapitalize="words"
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function ChoiceStep({
  emoji, title, subtitle, options, selected, onSelect,
}: {
  emoji: string;
  title: string;
  subtitle: string;
  options: { key: string; label: string; emoji: string }[];
  selected: string | null;
  onSelect: (key: string) => void;
}) {
  return (
    <ScrollView contentContainerStyle={styles.slideContent} showsVerticalScrollIndicator={false}>
      <View style={[styles.emojiCircle, { backgroundColor: `${Colors.primary}20` }]}>
        <Text style={styles.emojiLarge}>{emoji}</Text>
      </View>
      <Text style={styles.slideTitle}>{title}</Text>
      <Text style={styles.slideSubtitle}>{subtitle}</Text>
      <View style={styles.optionList}>
        {options.map(opt => {
          const active = selected === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              style={[styles.optionRow, active && styles.optionRowActive]}
              onPress={() => onSelect(opt.key)}
              activeOpacity={0.7}
            >
              <Text style={styles.optionEmoji}>{opt.emoji}</Text>
              <Text style={[styles.optionLabel, active && { color: Colors.primary, fontFamily: "Inter_600SemiBold" }]}>
                {opt.label}
              </Text>
              <View style={[styles.radio, active && styles.radioActive]}>
                {active && <View style={styles.radioDot} />}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
}

function MultiChoiceStep({
  emoji, title, subtitle, options, selected, onToggle, firstName,
}: {
  emoji: string;
  title: string;
  subtitle: string;
  options: { key: string; label: string; emoji: string }[];
  selected: string[];
  onToggle: (key: string) => void;
  firstName: string;
}) {
  return (
    <ScrollView contentContainerStyle={styles.slideContent} showsVerticalScrollIndicator={false}>
      <View style={[styles.emojiCircle, { backgroundColor: `${Colors.primary}20` }]}>
        <Text style={styles.emojiLarge}>{emoji}</Text>
      </View>
      <Text style={styles.slideTitle}>{title}</Text>
      <Text style={styles.slideSubtitle}>{subtitle}</Text>
      <View style={styles.optionList}>
        {options.map(opt => {
          const active = selected.includes(opt.key);
          return (
            <TouchableOpacity
              key={opt.key}
              style={[styles.optionRow, active && styles.optionRowActive]}
              onPress={() => onToggle(opt.key)}
              activeOpacity={0.7}
            >
              <Text style={styles.optionEmoji}>{opt.emoji}</Text>
              <Text style={[styles.optionLabel, active && { color: Colors.primary, fontFamily: "Inter_600SemiBold" }]}>
                {opt.label}
              </Text>
              <View style={[styles.checkbox, active && styles.checkboxActive]}>
                {active && <Feather name="check" size={12} color={Colors.background} />}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingVertical: 12, minHeight: 52 },
  backBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: Colors.card, alignItems: "center", justifyContent: "center" },
  skipAllBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: Colors.card },
  skipAllText: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.textMuted },

  progressTrack: { height: 3, backgroundColor: Colors.border, marginHorizontal: 20, borderRadius: 2, overflow: "hidden" },
  progressFill: { height: 3, backgroundColor: Colors.primary, borderRadius: 2 },

  stepCounter: { fontFamily: "Inter_500Medium", fontSize: 12, color: Colors.textMuted, textAlign: "center", marginTop: 10, marginBottom: 2 },

  slideContent: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 32, alignItems: "center" },

  emojiCircle: { width: 96, height: 96, borderRadius: 48, alignItems: "center", justifyContent: "center", marginBottom: 20 },
  emojiLarge: { fontSize: 44 },

  slideTitle: { fontFamily: "Inter_700Bold", fontSize: 24, color: Colors.text, textAlign: "center", marginBottom: 10, lineHeight: 32 },
  slideSubtitle: { fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.textSecondary, textAlign: "center", lineHeight: 22, marginBottom: 24 },

  nameInput: {
    width: "100%", backgroundColor: Colors.card, borderRadius: 16,
    paddingHorizontal: 20, paddingVertical: 18,
    fontFamily: "Inter_500Medium", fontSize: 18, color: Colors.text,
    borderWidth: 1.5, borderColor: Colors.border, textAlign: "center",
  },

  optionList: { width: "100%", gap: 10 },
  optionRow: {
    flexDirection: "row", alignItems: "center", gap: 14,
    backgroundColor: Colors.card, borderRadius: 16,
    paddingHorizontal: 18, paddingVertical: 16,
    borderWidth: 1.5, borderColor: "transparent",
  },
  optionRowActive: { borderColor: Colors.primary, backgroundColor: `${Colors.primary}12` },
  optionEmoji: { fontSize: 22, width: 28, textAlign: "center" },
  optionLabel: { flex: 1, fontFamily: "Inter_500Medium", fontSize: 15, color: Colors.text },

  radio: {
    width: 22, height: 22, borderRadius: 11,
    borderWidth: 2, borderColor: Colors.border,
    alignItems: "center", justifyContent: "center",
  },
  radioActive: { borderColor: Colors.primary },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.primary },

  checkbox: {
    width: 22, height: 22, borderRadius: 6,
    borderWidth: 2, borderColor: Colors.border,
    alignItems: "center", justifyContent: "center",
  },
  checkboxActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },

  footer: { paddingHorizontal: 24, paddingTop: 12 },
  ctaBtn: {
    backgroundColor: Colors.primary, borderRadius: 18,
    paddingVertical: 18, flexDirection: "row",
    alignItems: "center", justifyContent: "center",
  },
  ctaText: { fontFamily: "Inter_700Bold", fontSize: 17, color: Colors.background },
});
