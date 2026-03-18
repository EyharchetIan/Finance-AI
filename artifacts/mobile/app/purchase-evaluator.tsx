import React, { useState } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput, ScrollView,
  Platform, ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather, Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useFinance } from "@/context/FinanceContext";
import Colors from "@/constants/colors";

const RECOMMENDATION_CONFIG = {
  buy_now: { icon: "check-circle", color: Colors.primary, label: "Buy It!", bg: `${Colors.primary}22` },
  wait_24h: { icon: "clock", color: Colors.gold, label: "Wait 24 Hours", bg: `${Colors.gold}22` },
  wait_7days: { icon: "calendar", color: Colors.gold, label: "Wait 7 Days", bg: `${Colors.gold}22` },
  cheaper_alternative: { icon: "search", color: Colors.purple, label: "Find Alternative", bg: `${Colors.purple}22` },
  avoid: { icon: "x-circle", color: Colors.red, label: "Avoid It", bg: `${Colors.red}22` },
};

export default function PurchaseEvaluatorScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { goals, budget } = useFinance();
  const [form, setForm] = useState({
    itemName: "",
    price: "",
    monthlyIncome: (budget?.totalIncome || "").toString(),
    hourlyWage: "",
  });
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  async function evaluate() {
    if (!form.itemName || !form.price || !form.monthlyIncome) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLoading(true);
    try {
      const data = await api.ai.purchaseEvaluate({
        itemName: form.itemName,
        price: parseFloat(form.price),
        monthlyIncome: parseFloat(form.monthlyIncome),
        hourlyWage: parseFloat(form.hourlyWage || "0"),
        activeGoals: goals.map((g: any) => g.title),
      }, token);
      setResult(data);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  const rec = result ? RECOMMENDATION_CONFIG[result.recommendation as keyof typeof RECOMMENDATION_CONFIG] : null;

  return (
    <View style={[styles.container, { backgroundColor: Colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 8) }]}>
        <TouchableOpacity onPress={() => router.back()}>
          <Feather name="x" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Purchase Evaluator</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={styles.heroCard}>
          <Ionicons name="sparkles" size={28} color={Colors.gold} />
          <Text style={styles.heroTitle}>Should You Buy It?</Text>
          <Text style={styles.heroSubtitle}>AI-powered purchase analysis based on your finances</Text>
        </View>

        <View style={styles.form}>
          <Text style={styles.fieldLabel}>What do you want to buy?</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. iPhone 16, PlayStation 5..."
            placeholderTextColor={Colors.textMuted}
            value={form.itemName}
            onChangeText={v => setForm(f => ({ ...f, itemName: v }))}
          />

          <Text style={styles.fieldLabel}>Price ($)</Text>
          <TextInput
            style={styles.input}
            placeholder="0.00"
            placeholderTextColor={Colors.textMuted}
            keyboardType="decimal-pad"
            value={form.price}
            onChangeText={v => setForm(f => ({ ...f, price: v }))}
          />

          <Text style={styles.fieldLabel}>Monthly Income ($)</Text>
          <TextInput
            style={styles.input}
            placeholder="0.00"
            placeholderTextColor={Colors.textMuted}
            keyboardType="decimal-pad"
            value={form.monthlyIncome}
            onChangeText={v => setForm(f => ({ ...f, monthlyIncome: v }))}
          />

          <Text style={styles.fieldLabel}>Hourly Wage (optional, $)</Text>
          <TextInput
            style={styles.input}
            placeholder="0.00"
            placeholderTextColor={Colors.textMuted}
            keyboardType="decimal-pad"
            value={form.hourlyWage}
            onChangeText={v => setForm(f => ({ ...f, hourlyWage: v }))}
          />

          <TouchableOpacity
            style={[styles.evaluateBtn, (!form.itemName || !form.price || !form.monthlyIncome || loading) && styles.evaluateBtnDisabled]}
            onPress={evaluate}
            disabled={!form.itemName || !form.price || !form.monthlyIncome || loading}
          >
            {loading ? (
              <ActivityIndicator color={Colors.background} />
            ) : (
              <>
                <Ionicons name="sparkles" size={18} color={Colors.background} />
                <Text style={styles.evaluateBtnText}>Analyze Purchase</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {result && rec && (
          <View style={styles.resultSection}>
            {/* Main Verdict */}
            <View style={[styles.verdictCard, { backgroundColor: rec.bg }]}>
              <Feather name={rec.icon as any} size={40} color={rec.color} />
              <Text style={[styles.verdictLabel, { color: rec.color }]}>{rec.label}</Text>
              <Text style={styles.verdictReasoning}>{result.reasoning}</Text>
            </View>

            {/* Stats */}
            <View style={styles.statsGrid}>
              <View style={styles.statCard}>
                <Feather name="clock" size={18} color={Colors.gold} />
                <Text style={styles.statValue}>{result.hoursWorked}h</Text>
                <Text style={styles.statLabel}>Hours of work</Text>
              </View>
              <View style={styles.statCard}>
                <Feather name="calendar" size={18} color={Colors.purple} />
                <Text style={styles.statValue}>{result.daysWorked}d</Text>
                <Text style={styles.statLabel}>Work days</Text>
              </View>
              <View style={styles.statCard}>
                <Feather name="percent" size={18} color={Colors.primary} />
                <Text style={styles.statValue}>{result.percentOfIncome}%</Text>
                <Text style={styles.statLabel}>Of income</Text>
              </View>
            </View>

            {result.goalImpact && (
              <View style={styles.impactCard}>
                <Feather name="target" size={16} color={Colors.red} />
                <Text style={styles.impactText}>{result.goalImpact}</Text>
              </View>
            )}

            {result.alternativeSuggestion && (
              <View style={styles.alternativeCard}>
                <Feather name="search" size={16} color={Colors.purple} />
                <Text style={styles.alternativeText}>{result.alternativeSuggestion}</Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingBottom: 12 },
  title: { fontFamily: "Inter_700Bold", fontSize: 18, color: Colors.text },
  heroCard: { alignItems: "center", gap: 10, padding: 24, marginHorizontal: 20, backgroundColor: Colors.card, borderRadius: 20, marginBottom: 24, borderWidth: 1, borderColor: Colors.border },
  heroTitle: { fontFamily: "Inter_700Bold", fontSize: 22, color: Colors.text },
  heroSubtitle: { fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.textSecondary, textAlign: "center" },
  form: { paddingHorizontal: 20, gap: 4 },
  fieldLabel: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.textSecondary, marginBottom: 8, marginTop: 12, textTransform: "uppercase", letterSpacing: 0.5 },
  input: {
    backgroundColor: Colors.card, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13,
    fontFamily: "Inter_400Regular", fontSize: 16, color: Colors.text, borderWidth: 1, borderColor: Colors.border,
  },
  evaluateBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    backgroundColor: Colors.gold, borderRadius: 14, paddingVertical: 16, marginTop: 20,
  },
  evaluateBtnDisabled: { opacity: 0.5 },
  evaluateBtnText: { fontFamily: "Inter_700Bold", fontSize: 17, color: Colors.background },
  resultSection: { paddingHorizontal: 20, marginTop: 24, gap: 14 },
  verdictCard: { borderRadius: 20, padding: 24, alignItems: "center", gap: 10 },
  verdictLabel: { fontFamily: "Inter_700Bold", fontSize: 22 },
  verdictReasoning: { fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.text, textAlign: "center", lineHeight: 22 },
  statsGrid: { flexDirection: "row", gap: 10 },
  statCard: { flex: 1, backgroundColor: Colors.card, borderRadius: 14, padding: 14, alignItems: "center", gap: 6, borderWidth: 1, borderColor: Colors.border },
  statValue: { fontFamily: "Inter_700Bold", fontSize: 18, color: Colors.text },
  statLabel: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.textSecondary, textAlign: "center" },
  impactCard: { flexDirection: "row", gap: 10, backgroundColor: `${Colors.red}15`, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: `${Colors.red}30` },
  impactText: { flex: 1, fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.text, lineHeight: 20 },
  alternativeCard: { flexDirection: "row", gap: 10, backgroundColor: `${Colors.purple}15`, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: `${Colors.purple}30` },
  alternativeText: { flex: 1, fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.text, lineHeight: 20 },
});
