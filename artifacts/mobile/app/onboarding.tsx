import React, { useState, useEffect } from "react";
import { View, Text, StyleSheet, TouchableOpacity, TextInput, ScrollView, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import Colors from "@/constants/colors";

const AI_STYLES = [
  { key: "supportive", label: "Supportive", desc: "Encouraging and gentle", emoji: "🤗" },
  { key: "direct", label: "Direct", desc: "Straight to the point", emoji: "⚡" },
  { key: "motivational", label: "Motivational", desc: "Pumps you up", emoji: "🔥" },
  { key: "genz", label: "Gen Z", desc: "Casual and relatable", emoji: "✨" },
];

const MODES = [
  { key: "solo", label: "Solo", desc: "Just me", emoji: "👤" },
  { key: "couple", label: "Couple", desc: "Me & my partner", emoji: "💑" },
  { key: "family", label: "Family", desc: "Household budget", emoji: "👨‍👩‍👧" },
];

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    monthlyIncome: "",
    hourlyWage: "",
    hoursPerDay: "8",
    mode: "solo",
    aiStyle: "supportive",
    currency: "USD",
  });

  useEffect(() => {
    api.profile.get(token).then((p: any) => {
      if (p) {
        setForm({
          monthlyIncome: p.monthlyIncome ? p.monthlyIncome.toString() : "",
          hourlyWage: p.hourlyWage ? p.hourlyWage.toString() : "",
          hoursPerDay: p.hoursPerDay ? p.hoursPerDay.toString() : "8",
          mode: p.mode || "solo",
          aiStyle: p.aiStyle || "supportive",
          currency: p.currency || "USD",
        });
      }
    }).catch(() => {});
  }, []);

  async function handleSave() {
    try {
      await api.profile.save({
        monthlyIncome: parseFloat(form.monthlyIncome || "0"),
        hourlyWage: parseFloat(form.hourlyWage || "0"),
        hoursPerDay: parseFloat(form.hoursPerDay || "8"),
        mode: form.mode,
        aiStyle: form.aiStyle,
        currency: form.currency,
        onboardingComplete: true,
      }, token);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (err) {
      console.error(err);
    }
  }

  const steps = [
    {
      title: "Your Income",
      subtitle: "Help SmartMoney understand your finances",
      content: (
        <View style={styles.stepContent}>
          <Text style={styles.fieldLabel}>Monthly Income ($)</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. 4500"
            placeholderTextColor={Colors.textMuted}
            keyboardType="decimal-pad"
            value={form.monthlyIncome}
            onChangeText={v => setForm(f => ({ ...f, monthlyIncome: v }))}
          />
          <Text style={styles.fieldLabel}>Hourly Wage (optional)</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. 25"
            placeholderTextColor={Colors.textMuted}
            keyboardType="decimal-pad"
            value={form.hourlyWage}
            onChangeText={v => setForm(f => ({ ...f, hourlyWage: v }))}
          />
          <Text style={styles.fieldLabel}>Hours Worked Per Day</Text>
          <TextInput
            style={styles.input}
            placeholder="8"
            placeholderTextColor={Colors.textMuted}
            keyboardType="decimal-pad"
            value={form.hoursPerDay}
            onChangeText={v => setForm(f => ({ ...f, hoursPerDay: v }))}
          />
        </View>
      ),
    },
    {
      title: "Budget Mode",
      subtitle: "How do you manage your finances?",
      content: (
        <View style={styles.stepContent}>
          {MODES.map(m => (
            <TouchableOpacity
              key={m.key}
              style={[styles.optionCard, form.mode === m.key && styles.optionCardActive]}
              onPress={() => { setForm(f => ({ ...f, mode: m.key })); Haptics.selectionAsync(); }}
            >
              <Text style={styles.optionEmoji}>{m.emoji}</Text>
              <View>
                <Text style={styles.optionLabel}>{m.label}</Text>
                <Text style={styles.optionDesc}>{m.desc}</Text>
              </View>
              {form.mode === m.key && <Feather name="check-circle" size={20} color={Colors.primary} style={{ marginLeft: "auto" }} />}
            </TouchableOpacity>
          ))}
        </View>
      ),
    },
    {
      title: "AI Personality",
      subtitle: "How should your AI coach talk to you?",
      content: (
        <View style={styles.stepContent}>
          {AI_STYLES.map(s => (
            <TouchableOpacity
              key={s.key}
              style={[styles.optionCard, form.aiStyle === s.key && styles.optionCardActive]}
              onPress={() => { setForm(f => ({ ...f, aiStyle: s.key })); Haptics.selectionAsync(); }}
            >
              <Text style={styles.optionEmoji}>{s.emoji}</Text>
              <View>
                <Text style={styles.optionLabel}>{s.label}</Text>
                <Text style={styles.optionDesc}>{s.desc}</Text>
              </View>
              {form.aiStyle === s.key && <Feather name="check-circle" size={20} color={Colors.primary} style={{ marginLeft: "auto" }} />}
            </TouchableOpacity>
          ))}
        </View>
      ),
    },
  ];

  const current = steps[step];

  return (
    <View style={[styles.container, { backgroundColor: Colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 8) }]}>
        <TouchableOpacity onPress={() => step > 0 ? setStep(s => s - 1) : router.back()}>
          <Feather name={step > 0 ? "arrow-left" : "x"} size={24} color={Colors.text} />
        </TouchableOpacity>
        <View style={styles.progressDots}>
          {steps.map((_, i) => (
            <View key={i} style={[styles.dot, i === step && styles.dotActive, i < step && styles.dotDone]} />
          ))}
        </View>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.skipBtn}>Skip</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={styles.stepHeader}>
          <Text style={styles.stepTitle}>{current.title}</Text>
          <Text style={styles.stepSubtitle}>{current.subtitle}</Text>
        </View>
        {current.content}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 16) }]}>
        <TouchableOpacity
          style={styles.nextBtn}
          onPress={() => {
            if (step < steps.length - 1) {
              setStep(s => s + 1);
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            } else {
              handleSave();
            }
          }}
        >
          <Text style={styles.nextBtnText}>{step < steps.length - 1 ? "Continue" : "Save Profile"}</Text>
          <Feather name={step < steps.length - 1 ? "arrow-right" : "check"} size={18} color={Colors.background} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingBottom: 12 },
  progressDots: { flexDirection: "row", gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.border },
  dotActive: { width: 24, backgroundColor: Colors.primary },
  dotDone: { backgroundColor: Colors.primary },
  skipBtn: { fontFamily: "Inter_500Medium", fontSize: 15, color: Colors.textSecondary },
  stepHeader: { paddingHorizontal: 20, marginBottom: 32, marginTop: 16 },
  stepTitle: { fontFamily: "Inter_700Bold", fontSize: 30, color: Colors.text, marginBottom: 8 },
  stepSubtitle: { fontFamily: "Inter_400Regular", fontSize: 16, color: Colors.textSecondary },
  stepContent: { paddingHorizontal: 20, gap: 12 },
  fieldLabel: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.textSecondary, textTransform: "uppercase", letterSpacing: 0.5, marginTop: 4 },
  input: {
    backgroundColor: Colors.card, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 14,
    fontFamily: "Inter_400Regular", fontSize: 16, color: Colors.text, borderWidth: 1, borderColor: Colors.border,
  },
  optionCard: {
    flexDirection: "row", alignItems: "center", gap: 14, padding: 16,
    backgroundColor: Colors.card, borderRadius: 16, borderWidth: 1, borderColor: Colors.border,
  },
  optionCardActive: { borderColor: Colors.primary, backgroundColor: `${Colors.primary}15` },
  optionEmoji: { fontSize: 28 },
  optionLabel: { fontFamily: "Inter_700Bold", fontSize: 16, color: Colors.text },
  optionDesc: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary, marginTop: 2 },
  footer: { paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: Colors.border },
  nextBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: Colors.primary, borderRadius: 14, paddingVertical: 16 },
  nextBtnText: { fontFamily: "Inter_700Bold", fontSize: 17, color: Colors.background },
});
