import React, { useState, useRef, useEffect } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  ScrollView, Platform, Alert, Animated,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather, Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import * as Notifications from "expo-notifications";
import * as Location from "expo-location";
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

const BANKS = [
  "Chase", "Bank of America", "Wells Fargo", "Citibank", "US Bank",
  "Capital One", "TD Bank", "PNC Bank", "Ally Bank", "Other",
];

const STEPS = ["welcome", "income", "mode", "ai_style", "notifications", "location", "bank", "done"];

function StepIndicator({ current, total }: { current: number; total: number }) {
  return (
    <View style={styles.stepRow}>
      {Array.from({ length: total }).map((_, i) => (
        <View key={i} style={[styles.stepDot, i < current && { backgroundColor: Colors.primary, width: 20 }]} />
      ))}
    </View>
  );
}

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const { token, user } = useAuth();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    monthlyIncome: "",
    hourlyWage: "",
    hoursPerDay: "8",
    mode: "solo",
    aiStyle: "supportive",
    currency: "USD",
    location: "",
    bankName: "",
    notificationsEnabled: false,
    notificationToken: "",
  });
  const [notifGranted, setNotifGranted] = useState<null | boolean>(null);
  const [locationGranted, setLocationGranted] = useState<null | boolean>(null);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    api.profile.get(token).then((p: any) => {
      if (p) {
        setForm(prev => ({
          ...prev,
          monthlyIncome: p.monthlyIncome ? p.monthlyIncome.toString() : "",
          hourlyWage: p.hourlyWage ? p.hourlyWage.toString() : "",
          hoursPerDay: p.hoursPerDay ? p.hoursPerDay.toString() : "8",
          mode: p.mode || "solo",
          aiStyle: p.aiStyle || "supportive",
          currency: p.currency || "USD",
          location: p.location || "",
          bankName: p.bankName || "",
          notificationsEnabled: p.notificationsEnabled || false,
        }));
      }
    }).catch(() => {});
  }, []);

  function animateToNext(fn: () => void) {
    Animated.sequence([
      Animated.timing(fadeAnim, { toValue: 0, duration: 150, useNativeDriver: Platform.OS !== "web" }),
      Animated.timing(fadeAnim, { toValue: 1, duration: 200, useNativeDriver: Platform.OS !== "web" }),
    ]).start();
    setTimeout(fn, 150);
  }

  function next() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    animateToNext(() => setStep(s => Math.min(s + 1, STEPS.length - 1)));
  }

  function back() {
    if (step === 0) { router.back(); return; }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    animateToNext(() => setStep(s => Math.max(s - 1, 0)));
  }

  async function requestNotifications() {
    if (Platform.OS === "web") { setNotifGranted(true); setForm(f => ({ ...f, notificationsEnabled: true })); next(); return; }
    try {
      const { status: existing } = await Notifications.getPermissionsAsync();
      if (existing === "granted") {
        const token = (await Notifications.getExpoPushTokenAsync()).data;
        setForm(f => ({ ...f, notificationsEnabled: true, notificationToken: token }));
        setNotifGranted(true);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        next();
        return;
      }
      const { status } = await Notifications.requestPermissionsAsync();
      if (status === "granted") {
        const token = (await Notifications.getExpoPushTokenAsync()).data;
        setForm(f => ({ ...f, notificationsEnabled: true, notificationToken: token }));
        setNotifGranted(true);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        setNotifGranted(false);
      }
    } catch (e) {
      console.error(e);
      setNotifGranted(false);
    }
    next();
  }

  async function requestLocation() {
    if (Platform.OS === "web") { setLocationGranted(true); next(); return; }
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === "granted") {
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        const geo = await Location.reverseGeocodeAsync(loc.coords);
        if (geo[0]) {
          const place = [geo[0].city, geo[0].region, geo[0].country].filter(Boolean).join(", ");
          setForm(f => ({ ...f, location: place }));
        }
        setLocationGranted(true);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        setLocationGranted(false);
      }
    } catch {
      setLocationGranted(false);
    }
    next();
  }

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
        location: form.location,
        bankName: form.bankName,
        notificationsEnabled: form.notificationsEnabled,
        notificationToken: form.notificationToken,
      }, token);
    } catch {}
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace("/(tabs)");
  }

  const currentStep = STEPS[step];
  const totalVisible = STEPS.length - 2; // exclude welcome and done

  return (
    <View style={[styles.container, { backgroundColor: Colors.background }]}>
      {/* Header */}
      <View style={[styles.topBar, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 14) }]}>
        <TouchableOpacity onPress={back} style={styles.backBtn}>
          <Feather name={step === 0 ? "x" : "arrow-left"} size={20} color={Colors.text} />
        </TouchableOpacity>
        {step > 0 && step < STEPS.length - 1 && (
          <StepIndicator current={step} total={totalVisible} />
        )}
        {step > 0 && step < STEPS.length - 1 && (
          <TouchableOpacity onPress={next}>
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        )}
        {(step === 0 || step === STEPS.length - 1) && <View style={{ width: 40 }} />}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 30 }]} keyboardShouldPersistTaps="handled">
        <Animated.View style={{ opacity: fadeAnim }}>

          {/* WELCOME */}
          {currentStep === "welcome" && (
            <View style={styles.stepWrap}>
              <View style={styles.bigIcon}>
                <Ionicons name="sparkles" size={42} color={Colors.background} />
              </View>
              <Text style={styles.welcomeTitle}>Welcome{user?.firstName ? `, ${user.firstName}` : ""}! 👋</Text>
              <Text style={styles.welcomeSub}>Let's set up SmartMoney to give you personalized financial advice. It only takes a minute.</Text>
              <View style={styles.featureList}>
                {[
                  { icon: "bar-chart-2", text: "Track all your spending automatically" },
                  { icon: "camera", text: "Scan receipts with one tap" },
                  { icon: "tag", text: "Find discounts you're missing" },
                  { icon: "cpu", text: "Get AI coaching on your finances" },
                ].map((f, i) => (
                  <View key={i} style={styles.featureItem}>
                    <View style={styles.featureIconWrap}>
                      <Feather name={f.icon as any} size={16} color={Colors.primary} />
                    </View>
                    <Text style={styles.featureText}>{f.text}</Text>
                  </View>
                ))}
              </View>
              <TouchableOpacity style={styles.primaryBtn} onPress={next}>
                <Text style={styles.primaryBtnText}>Get Started</Text>
                <Feather name="arrow-right" size={18} color={Colors.background} />
              </TouchableOpacity>
            </View>
          )}

          {/* INCOME */}
          {currentStep === "income" && (
            <View style={styles.stepWrap}>
              <Text style={styles.stepEmoji}>💰</Text>
              <Text style={styles.stepTitle}>What's your income?</Text>
              <Text style={styles.stepSub}>This helps the AI give you accurate advice and calculate how much purchases really cost you.</Text>
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Monthly take-home pay</Text>
                <View style={styles.inputWrap}>
                  <Text style={styles.inputPrefix}>$</Text>
                  <TextInput
                    style={styles.inputField}
                    placeholder="3,500"
                    placeholderTextColor={Colors.textMuted}
                    value={form.monthlyIncome}
                    onChangeText={v => setForm(f => ({ ...f, monthlyIncome: v }))}
                    keyboardType="numeric"
                  />
                </View>
              </View>
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Hourly wage (optional)</Text>
                <View style={styles.inputWrap}>
                  <Text style={styles.inputPrefix}>$</Text>
                  <TextInput
                    style={styles.inputField}
                    placeholder="22.50"
                    placeholderTextColor={Colors.textMuted}
                    value={form.hourlyWage}
                    onChangeText={v => setForm(f => ({ ...f, hourlyWage: v }))}
                    keyboardType="numeric"
                  />
                  <Text style={styles.inputSuffix}>/hr</Text>
                </View>
                <Text style={styles.formHint}>Used to show how many hours a purchase costs you</Text>
              </View>
              <TouchableOpacity style={styles.primaryBtn} onPress={next}>
                <Text style={styles.primaryBtnText}>Continue</Text>
                <Feather name="arrow-right" size={18} color={Colors.background} />
              </TouchableOpacity>
            </View>
          )}

          {/* MODE */}
          {currentStep === "mode" && (
            <View style={styles.stepWrap}>
              <Text style={styles.stepEmoji}>👥</Text>
              <Text style={styles.stepTitle}>Who are you budgeting for?</Text>
              <Text style={styles.stepSub}>The AI will tailor its advice based on your household situation.</Text>
              <View style={styles.optionGrid}>
                {MODES.map(m => (
                  <TouchableOpacity
                    key={m.key}
                    style={[styles.optionCard, form.mode === m.key && styles.optionCardActive]}
                    onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setForm(f => ({ ...f, mode: m.key })); }}
                  >
                    <Text style={{ fontSize: 30 }}>{m.emoji}</Text>
                    <Text style={[styles.optionLabel, form.mode === m.key && { color: Colors.primary }]}>{m.label}</Text>
                    <Text style={styles.optionDesc}>{m.desc}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TouchableOpacity style={styles.primaryBtn} onPress={next}>
                <Text style={styles.primaryBtnText}>Continue</Text>
                <Feather name="arrow-right" size={18} color={Colors.background} />
              </TouchableOpacity>
            </View>
          )}

          {/* AI STYLE */}
          {currentStep === "ai_style" && (
            <View style={styles.stepWrap}>
              <Text style={styles.stepEmoji}>🤖</Text>
              <Text style={styles.stepTitle}>How should AI talk to you?</Text>
              <Text style={styles.stepSub}>Pick the coaching style that motivates you most.</Text>
              <View style={styles.optionGrid}>
                {AI_STYLES.map(s => (
                  <TouchableOpacity
                    key={s.key}
                    style={[styles.optionCard, form.aiStyle === s.key && styles.optionCardActive]}
                    onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setForm(f => ({ ...f, aiStyle: s.key })); }}
                  >
                    <Text style={{ fontSize: 30 }}>{s.emoji}</Text>
                    <Text style={[styles.optionLabel, form.aiStyle === s.key && { color: Colors.primary }]}>{s.label}</Text>
                    <Text style={styles.optionDesc}>{s.desc}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TouchableOpacity style={styles.primaryBtn} onPress={next}>
                <Text style={styles.primaryBtnText}>Continue</Text>
                <Feather name="arrow-right" size={18} color={Colors.background} />
              </TouchableOpacity>
            </View>
          )}

          {/* NOTIFICATIONS */}
          {currentStep === "notifications" && (
            <View style={styles.stepWrap}>
              <Text style={styles.stepEmoji}>🔔</Text>
              <Text style={styles.stepTitle}>Stay on top of your money</Text>
              <Text style={styles.stepSub}>Get alerts when you're close to your spending limits, have upcoming bills, or hit a savings milestone.</Text>
              <View style={styles.notifList}>
                {[
                  { icon: "alert-circle", text: "Budget limit warnings", color: Colors.gold },
                  { icon: "trending-up", text: "Savings goal progress", color: Colors.primary },
                  { icon: "calendar", text: "Upcoming bill reminders", color: Colors.purple },
                  { icon: "award", text: "Financial health tips", color: Colors.accent },
                ].map((n, i) => (
                  <View key={i} style={styles.notifItem}>
                    <View style={[styles.notifIcon, { backgroundColor: `${n.color}20` }]}>
                      <Feather name={n.icon as any} size={16} color={n.color} />
                    </View>
                    <Text style={styles.notifText}>{n.text}</Text>
                  </View>
                ))}
              </View>
              <TouchableOpacity style={styles.primaryBtn} onPress={requestNotifications}>
                <Ionicons name="notifications" size={18} color={Colors.background} />
                <Text style={styles.primaryBtnText}>Enable Notifications</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.secondaryBtn} onPress={next}>
                <Text style={styles.secondaryBtnText}>Not now</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* LOCATION */}
          {currentStep === "location" && (
            <View style={styles.stepWrap}>
              <Text style={styles.stepEmoji}>📍</Text>
              <Text style={styles.stepTitle}>Your location</Text>
              <Text style={styles.stepSub}>Used to find local deals, discounts, and region-specific financial advice. Never shared with third parties.</Text>
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>City / Region (optional)</Text>
                <TextInput
                  style={styles.textInputFull}
                  placeholder="e.g. New York, NY"
                  placeholderTextColor={Colors.textMuted}
                  value={form.location}
                  onChangeText={v => setForm(f => ({ ...f, location: v }))}
                />
              </View>
              {Platform.OS !== "web" && (
                <TouchableOpacity style={styles.detectBtn} onPress={requestLocation}>
                  <Feather name="map-pin" size={16} color={Colors.primary} />
                  <Text style={styles.detectBtnText}>Detect my location automatically</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.primaryBtn} onPress={next}>
                <Text style={styles.primaryBtnText}>Continue</Text>
                <Feather name="arrow-right" size={18} color={Colors.background} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.secondaryBtn} onPress={next}>
                <Text style={styles.secondaryBtnText}>Skip for now</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* BANK */}
          {currentStep === "bank" && (
            <View style={styles.stepWrap}>
              <Text style={styles.stepEmoji}>🏦</Text>
              <Text style={styles.stepTitle}>Your primary bank</Text>
              <Text style={styles.stepSub}>Let us know where you bank so we can give you bank-specific tips and cashback recommendations.</Text>
              <View style={styles.bankGrid}>
                {BANKS.map(b => (
                  <TouchableOpacity
                    key={b}
                    style={[styles.bankChip, form.bankName === b && styles.bankChipActive]}
                    onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setForm(f => ({ ...f, bankName: b })); }}
                  >
                    <Text style={[styles.bankChipText, form.bankName === b && { color: Colors.primary }]}>{b}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Or type your bank name</Text>
                <TextInput
                  style={styles.textInputFull}
                  placeholder="Bank name"
                  placeholderTextColor={Colors.textMuted}
                  value={form.bankName}
                  onChangeText={v => setForm(f => ({ ...f, bankName: v }))}
                />
              </View>
              <TouchableOpacity style={styles.primaryBtn} onPress={handleSave}>
                <Ionicons name="checkmark-circle" size={18} color={Colors.background} />
                <Text style={styles.primaryBtnText}>Finish Setup</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.secondaryBtn} onPress={handleSave}>
                <Text style={styles.secondaryBtnText}>Skip for now</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* DONE */}
          {currentStep === "done" && (
            <View style={styles.stepWrap}>
              <Text style={{ fontSize: 60 }}>🎉</Text>
              <Text style={styles.welcomeTitle}>You're all set!</Text>
              <Text style={styles.welcomeSub}>SmartMoney is ready to help you take control of your finances. Start by adding your first transaction or let the AI coach you.</Text>
              <TouchableOpacity style={styles.primaryBtn} onPress={handleSave}>
                <Text style={styles.primaryBtnText}>Go to Dashboard</Text>
                <Feather name="arrow-right" size={18} color={Colors.background} />
              </TouchableOpacity>
            </View>
          )}

        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 20, paddingBottom: 12,
  },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.card, alignItems: "center", justifyContent: "center" },
  stepRow: { flexDirection: "row", gap: 6, alignItems: "center" },
  stepDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.border },
  skipText: { fontFamily: "Inter_500Medium", fontSize: 14, color: Colors.textSecondary },

  content: { paddingHorizontal: 24 },
  stepWrap: { paddingTop: 20, gap: 20 },

  bigIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: Colors.primary, alignItems: "center", justifyContent: "center", alignSelf: "center" },
  welcomeTitle: { fontFamily: "Inter_700Bold", fontSize: 28, color: Colors.text, textAlign: "center", lineHeight: 36 },
  welcomeSub: { fontFamily: "Inter_400Regular", fontSize: 16, color: Colors.textSecondary, textAlign: "center", lineHeight: 24 },
  featureList: { gap: 12 },
  featureItem: { flexDirection: "row", alignItems: "center", gap: 12 },
  featureIconWrap: { width: 36, height: 36, borderRadius: 10, backgroundColor: `${Colors.primary}20`, alignItems: "center", justifyContent: "center" },
  featureText: { fontFamily: "Inter_500Medium", fontSize: 15, color: Colors.text, flex: 1 },

  stepEmoji: { fontSize: 48, textAlign: "center" },
  stepTitle: { fontFamily: "Inter_700Bold", fontSize: 26, color: Colors.text, textAlign: "center" },
  stepSub: { fontFamily: "Inter_400Regular", fontSize: 15, color: Colors.textSecondary, textAlign: "center", lineHeight: 22 },

  formGroup: { gap: 8 },
  formLabel: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.textSecondary },
  formHint: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textMuted },
  inputWrap: { flexDirection: "row", alignItems: "center", backgroundColor: Colors.card, borderRadius: 14, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: 14 },
  inputPrefix: { fontFamily: "Inter_600SemiBold", fontSize: 18, color: Colors.textSecondary, marginRight: 4 },
  inputField: { flex: 1, fontFamily: "Inter_400Regular", fontSize: 18, color: Colors.text, paddingVertical: 14 },
  inputSuffix: { fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.textSecondary },
  textInputFull: { backgroundColor: Colors.card, borderRadius: 14, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: 16, paddingVertical: 14, fontFamily: "Inter_400Regular", fontSize: 16, color: Colors.text },

  optionGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  optionCard: { flex: 1, minWidth: 100, backgroundColor: Colors.card, borderRadius: 16, borderWidth: 2, borderColor: Colors.border, padding: 16, alignItems: "center", gap: 6 },
  optionCardActive: { borderColor: Colors.primary, backgroundColor: `${Colors.primary}12` },
  optionLabel: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.text },
  optionDesc: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.textSecondary, textAlign: "center" },

  notifList: { gap: 12 },
  notifItem: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: Colors.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: Colors.border },
  notifIcon: { width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  notifText: { fontFamily: "Inter_500Medium", fontSize: 14, color: Colors.text },

  detectBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1, borderColor: `${Colors.primary}40`, borderRadius: 12, paddingVertical: 12 },
  detectBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.primary },

  bankGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  bankChip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.border },
  bankChipActive: { borderColor: Colors.primary, backgroundColor: `${Colors.primary}20` },
  bankChipText: { fontFamily: "Inter_500Medium", fontSize: 14, color: Colors.text },

  primaryBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: Colors.primary, borderRadius: 16, paddingVertical: 16 },
  primaryBtnText: { fontFamily: "Inter_700Bold", fontSize: 16, color: Colors.background },
  secondaryBtn: { alignItems: "center", paddingVertical: 10 },
  secondaryBtnText: { fontFamily: "Inter_500Medium", fontSize: 15, color: Colors.textSecondary },
});
