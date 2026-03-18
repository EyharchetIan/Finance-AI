import React, { useState, useMemo } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Platform, Dimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import Svg, { Rect, Text as SvgText, Line } from "react-native-svg";
import { useFinance } from "@/context/FinanceContext";
import Colors from "@/constants/colors";

const { width } = Dimensions.get("window");

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}
function fmt(n: number, d = 0) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: d }).format(n);
}

function tap() { if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }

const SCENARIO_TYPES = [
  { id: "save_daily", icon: "calendar", label: "Save per day", emoji: "☕", desc: "Skip a coffee, save a fortune" },
  { id: "cancel_sub", icon: "x-circle", label: "Cancel a subscription", emoji: "📺", desc: "Cut subscriptions, see the impact" },
  { id: "cut_category", icon: "scissors", label: "Spend less on a category", emoji: "🛒", desc: "Trim a spending category" },
  { id: "invest", icon: "trending-up", label: "Monthly investment", emoji: "📈", desc: "What if you invested monthly?" },
];

const CATEGORIES = ["Food", "Shopping", "Entertainment", "Transport", "Subscriptions", "Other"];

function ProjectionChart({ monthly, months = 12 }: { monthly: number; months?: number }) {
  const chartW = width - 88;
  const barCount = Math.min(months, 12);
  const maxVal = monthly * barCount;
  const barW = Math.max(16, (chartW / barCount) - 6);
  const gap = (chartW - barCount * barW) / (barCount + 1);
  const chartH = 100;

  return (
    <Svg width={chartW} height={chartH + 20}>
      {Array.from({ length: barCount }, (_, i) => {
        const val = monthly * (i + 1);
        const barH = Math.max(4, (val / maxVal) * chartH);
        const x = gap + i * (barW + gap);
        const y = chartH - barH;
        const isLast = i === barCount - 1;
        return (
          <React.Fragment key={i}>
            <Rect x={x} y={y} width={barW} height={barH} rx={4}
              fill={isLast ? Colors.primary : `${Colors.primary}55`} />
            {(i === 0 || i === Math.floor(barCount / 2) || isLast) && (
              <SvgText x={x + barW / 2} y={chartH + 14} textAnchor="middle"
                fontSize={8} fontFamily="Inter_500Medium" fill={Colors.textMuted}>
                M{i + 1}
              </SvgText>
            )}
          </React.Fragment>
        );
      })}
    </Svg>
  );
}

export default function WhatIfScreen() {
  const insets = useSafeAreaInsets();
  const { transactions, goals, budget } = useFinance();
  const [scenarioType, setScenarioType] = useState("save_daily");
  const [amount, setAmount] = useState("5");
  const [subName, setSubName] = useState("Netflix");
  const [category, setCategory] = useState("Food");
  const [cutPct, setCutPct] = useState("20");
  const [investReturn, setInvestReturn] = useState("7");

  const monthlyIncome = budget?.totalIncome ?? 0;
  const hourlyWage = monthlyIncome > 0 ? monthlyIncome / (22 * 8) : 20;

  const result = useMemo(() => {
    const n = parseFloat(amount) || 0;
    const pct = parseFloat(cutPct) / 100 || 0.2;
    const ret = parseFloat(investReturn) / 100 / 12 || 0.07 / 12;

    switch (scenarioType) {
      case "save_daily": {
        const monthly = n * 30;
        const yearly = n * 365;
        const hoursWorth = yearly / Math.max(hourlyWage, 1);
        const timeToGoal = goals[0] ? Math.ceil((goals[0].targetAmount - goals[0].currentAmount) / monthly) : null;
        return { monthly, yearly, hoursWorth, timeToGoal, goal: goals[0] };
      }
      case "cancel_sub": {
        const monthly = n;
        const yearly = n * 12;
        const hoursWorth = yearly / Math.max(hourlyWage, 1);
        return { monthly, yearly, hoursWorth, timeToGoal: null, goal: null };
      }
      case "cut_category": {
        const catSpend = transactions
          .filter(t => t.category === category && t.type !== "income")
          .reduce((s: number, t: any) => s + Number(t.amount), 0);
        const monthly = catSpend * pct;
        const yearly = monthly * 12;
        const hoursWorth = yearly / Math.max(hourlyWage, 1);
        const timeToGoal = goals[0] && monthly > 0 ? Math.ceil((goals[0].targetAmount - goals[0].currentAmount) / monthly) : null;
        return { monthly, yearly, hoursWorth, catSpend, timeToGoal, goal: goals[0] };
      }
      case "invest": {
        const monthly = n;
        // Future value with compound interest: FV = PMT * ((1+r)^n - 1) / r
        const fv12 = monthly * ((Math.pow(1 + ret, 12) - 1) / ret);
        const fv60 = monthly * ((Math.pow(1 + ret, 60) - 1) / ret);
        const fv120 = monthly * ((Math.pow(1 + ret, 120) - 1) / ret);
        return { monthly, yearly: monthly * 12, fv12, fv60, fv120, hoursWorth: 0, timeToGoal: null, goal: null };
      }
      default:
        return { monthly: 0, yearly: 0, hoursWorth: 0, timeToGoal: null, goal: null };
    }
  }, [scenarioType, amount, cutPct, category, investReturn, transactions, goals, budget]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>What if…?</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

        <Text style={styles.intro}>Test financial scenarios and see how small changes compound over time. ✨</Text>

        {/* Scenario Type */}
        <View style={styles.scenarioGrid}>
          {SCENARIO_TYPES.map(s => (
            <TouchableOpacity key={s.id}
              style={[styles.scenarioCard, scenarioType === s.id && styles.scenarioCardActive]}
              onPress={() => { tap(); setScenarioType(s.id); }}>
              <Text style={{ fontSize: 24 }}>{s.emoji}</Text>
              <Text style={[styles.scenarioLabel, scenarioType === s.id && { color: Colors.primary }]}>{s.label}</Text>
              <Text style={styles.scenarioDesc}>{s.desc}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Input */}
        <View style={styles.inputSection}>
          {scenarioType === "save_daily" && (
            <>
              <Text style={styles.inputLabel}>How much would you save per day?</Text>
              <View style={styles.inputRow}>
                <Text style={styles.inputPrefix}>$</Text>
                <TextInput style={styles.input} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="5.00" placeholderTextColor={Colors.textMuted} />
                <Text style={styles.inputSuffix}>/ day</Text>
              </View>
              <Text style={styles.inputHint}>💡 Skipping one coffee a day = {fmt(parseFloat(amount || "0") * 365)} per year</Text>
            </>
          )}
          {scenarioType === "cancel_sub" && (
            <>
              <Text style={styles.inputLabel}>Which subscription would you cancel?</Text>
              <TextInput style={[styles.input, { marginBottom: 12 }]} value={subName} onChangeText={setSubName} placeholder="Netflix, Spotify, Gym..." placeholderTextColor={Colors.textMuted} />
              <Text style={styles.inputLabel}>Monthly cost?</Text>
              <View style={styles.inputRow}>
                <Text style={styles.inputPrefix}>$</Text>
                <TextInput style={styles.input} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="15.99" placeholderTextColor={Colors.textMuted} />
                <Text style={styles.inputSuffix}>/ month</Text>
              </View>
            </>
          )}
          {scenarioType === "cut_category" && (
            <>
              <Text style={styles.inputLabel}>Which category?</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {CATEGORIES.map(c => (
                    <TouchableOpacity key={c}
                      style={[styles.catChip, category === c && styles.catChipActive]}
                      onPress={() => { tap(); setCategory(c); }}>
                      <Text style={[styles.catChipText, category === c && { color: Colors.primary }]}>{c}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
              <Text style={styles.inputLabel}>Cut spending by?</Text>
              <View style={styles.inputRow}>
                <TextInput style={styles.input} value={cutPct} onChangeText={setCutPct} keyboardType="decimal-pad" placeholder="20" placeholderTextColor={Colors.textMuted} />
                <Text style={styles.inputSuffix}>%</Text>
              </View>
              {(result as any).catSpend > 0 && (
                <Text style={styles.inputHint}>Your {category} spending: {formatCurrency((result as any).catSpend)}/month</Text>
              )}
            </>
          )}
          {scenarioType === "invest" && (
            <>
              <Text style={styles.inputLabel}>Monthly investment amount?</Text>
              <View style={styles.inputRow}>
                <Text style={styles.inputPrefix}>$</Text>
                <TextInput style={styles.input} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="200" placeholderTextColor={Colors.textMuted} />
                <Text style={styles.inputSuffix}>/ month</Text>
              </View>
              <Text style={styles.inputLabel}>Expected annual return?</Text>
              <View style={styles.inputRow}>
                <TextInput style={styles.input} value={investReturn} onChangeText={setInvestReturn} keyboardType="decimal-pad" placeholder="7" placeholderTextColor={Colors.textMuted} />
                <Text style={styles.inputSuffix}>% per year</Text>
              </View>
              <Text style={styles.inputHint}>💡 S&P 500 historical average: ~7% per year (inflation-adjusted)</Text>
            </>
          )}
        </View>

        {/* Results */}
        {result.monthly > 0 && (
          <View style={styles.results}>
            <Text style={styles.resultsTitle}>Here's the impact 💥</Text>

            {scenarioType !== "invest" ? (
              <>
                <View style={styles.resultGrid}>
                  <View style={styles.resultCard}>
                    <Text style={styles.resultLabel}>Per month</Text>
                    <Text style={[styles.resultValue, { color: Colors.primary }]}>{formatCurrency(result.monthly)}</Text>
                  </View>
                  <View style={styles.resultCard}>
                    <Text style={styles.resultLabel}>Per year</Text>
                    <Text style={[styles.resultValue, { color: Colors.gold }]}>{formatCurrency(result.yearly)}</Text>
                  </View>
                  <View style={styles.resultCard}>
                    <Text style={styles.resultLabel}>In 5 years</Text>
                    <Text style={[styles.resultValue, { color: Colors.purple }]}>{formatCurrency(result.yearly * 5)}</Text>
                  </View>
                  <View style={styles.resultCard}>
                    <Text style={styles.resultLabel}>Hours of work saved</Text>
                    <Text style={[styles.resultValue, { color: "#38BDF8" }]}>{Math.round(result.hoursWorth)}h</Text>
                  </View>
                </View>

                {(result as any).timeToGoal && (result as any).goal && (
                  <View style={styles.goalImpact}>
                    <Text style={{ fontSize: 24 }}>{(result as any).goal.emoji}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.goalImpactTitle}>
                        Reach "{(result as any).goal.title}" in {(result as any).timeToGoal} months
                      </Text>
                      <Text style={styles.goalImpactSub}>
                        By saving {formatCurrency(result.monthly)}/month from this change alone
                      </Text>
                    </View>
                  </View>
                )}

                <Text style={styles.chartTitle}>12-month savings projection</Text>
                <ProjectionChart monthly={result.monthly} months={12} />
              </>
            ) : (
              <>
                <View style={styles.resultGrid}>
                  <View style={styles.resultCard}>
                    <Text style={styles.resultLabel}>After 1 year</Text>
                    <Text style={[styles.resultValue, { color: Colors.primary }]}>{formatCurrency((result as any).fv12)}</Text>
                  </View>
                  <View style={styles.resultCard}>
                    <Text style={styles.resultLabel}>After 5 years</Text>
                    <Text style={[styles.resultValue, { color: Colors.gold }]}>{formatCurrency((result as any).fv60)}</Text>
                  </View>
                  <View style={[styles.resultCard, { minWidth: "90%" }]}>
                    <Text style={styles.resultLabel}>After 10 years (compounding magic! 🪄)</Text>
                    <Text style={[styles.resultValue, { color: "#A78BFA", fontSize: 28 }]}>{formatCurrency((result as any).fv120)}</Text>
                    <Text style={styles.resultNote}>Total contributed: {formatCurrency(result.monthly * 120)} · Gains: {formatCurrency((result as any).fv120 - result.monthly * 120)}</Text>
                  </View>
                </View>

                <Text style={styles.chartTitle}>12-month growth projection</Text>
                <ProjectionChart monthly={(result as any).fv12 / 12} months={12} />
              </>
            )}

            <TouchableOpacity style={styles.actionBtn} onPress={() => { tap(); router.push("/(tabs)/goals"); }}>
              <Feather name="target" size={16} color={Colors.background} />
              <Text style={styles.actionBtnText}>Turn this into a savings goal</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Fun preset scenarios */}
        <Text style={styles.presetsTitle}>Try these scenarios →</Text>
        <View style={styles.presets}>
          {[
            { emoji: "☕", label: "Skip daily coffee", type: "save_daily", val: "5" },
            { emoji: "🍕", label: "Cook at home more", type: "cut_category", cat: "Food", cut: "30" },
            { emoji: "📺", label: "Cancel 2 streaming apps", type: "cancel_sub", val: "30" },
            { emoji: "🚗", label: "Carpool instead of Uber", type: "cut_category", cat: "Transport", cut: "40" },
          ].map((p, i) => (
            <TouchableOpacity key={i} style={styles.presetChip} onPress={() => {
              tap();
              setScenarioType(p.type);
              if (p.val) setAmount(p.val);
              if (p.cat) setCategory(p.cat);
              if (p.cut) setCutPct(p.cut);
            }}>
              <Text style={{ fontSize: 18 }}>{p.emoji}</Text>
              <Text style={styles.presetLabel}>{p.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingVertical: 16, gap: 12 },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Colors.card, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, fontFamily: "Inter_700Bold", fontSize: 22, color: Colors.text, textAlign: "center" },
  content: { paddingHorizontal: 20 },
  intro: { fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.textSecondary, textAlign: "center", marginBottom: 20, lineHeight: 22 },

  scenarioGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 20 },
  scenarioCard: { flex: 1, minWidth: "45%", backgroundColor: Colors.card, borderRadius: 16, padding: 14, alignItems: "center", gap: 6, borderWidth: 1.5, borderColor: "transparent" },
  scenarioCardActive: { borderColor: Colors.primary, backgroundColor: `${Colors.primary}12` },
  scenarioLabel: { fontFamily: "Inter_600SemiBold", fontSize: 12, color: Colors.text, textAlign: "center" },
  scenarioDesc: { fontFamily: "Inter_400Regular", fontSize: 10, color: Colors.textMuted, textAlign: "center" },

  inputSection: { backgroundColor: Colors.card, borderRadius: 18, padding: 18, marginBottom: 20, gap: 8, borderWidth: 1, borderColor: Colors.border },
  inputLabel: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.textSecondary, marginBottom: 4 },
  inputRow: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: Colors.background, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 2, borderWidth: 1, borderColor: Colors.border },
  inputPrefix: { fontFamily: "Inter_700Bold", fontSize: 18, color: Colors.primary },
  input: { flex: 1, fontFamily: "Inter_600SemiBold", fontSize: 22, color: Colors.text, paddingVertical: 12 },
  inputSuffix: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.textMuted },
  inputHint: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textMuted, lineHeight: 18 },

  catChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: Colors.background, borderWidth: 1, borderColor: Colors.border },
  catChipActive: { borderColor: Colors.primary, backgroundColor: `${Colors.primary}15` },
  catChipText: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.textSecondary },

  results: { backgroundColor: Colors.card, borderRadius: 18, padding: 18, marginBottom: 20, borderWidth: 1, borderColor: Colors.border },
  resultsTitle: { fontFamily: "Inter_700Bold", fontSize: 18, color: Colors.text, marginBottom: 16 },
  resultGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 16 },
  resultCard: { flex: 1, minWidth: "45%", backgroundColor: Colors.background, borderRadius: 12, padding: 12 },
  resultLabel: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.textMuted, marginBottom: 4 },
  resultValue: { fontFamily: "Inter_700Bold", fontSize: 22 },
  resultNote: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.textMuted, marginTop: 4 },

  goalImpact: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: `${Colors.primary}10`, borderRadius: 12, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: `${Colors.primary}25` },
  goalImpactTitle: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.text, marginBottom: 3 },
  goalImpactSub: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textSecondary },

  chartTitle: { fontFamily: "Inter_500Medium", fontSize: 12, color: Colors.textMuted, marginBottom: 8, marginTop: 4 },

  actionBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: Colors.primary, borderRadius: 14, paddingVertical: 14, marginTop: 12 },
  actionBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.background },

  presetsTitle: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.textSecondary, marginBottom: 10 },
  presets: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  presetChip: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.border },
  presetLabel: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.text },
});
