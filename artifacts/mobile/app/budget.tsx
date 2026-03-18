import React, { useState, useEffect } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useFinance } from "@/context/FinanceContext";
import Colors from "@/constants/colors";

const CATEGORY_COLORS: Record<string, string> = {
  Food: "#FF6B6B", Groceries: "#4ECDC4", Transport: "#45B7D1", Gas: "#FFA07A",
  Shopping: "#98D8C8", Entertainment: "#DDA0DD", Subscriptions: "#778899",
  Health: "#FF69B4", Education: "#87CEEB", Travel: "#20B2AA",
  Bills: "#F4A460", Rent: "#9370DB", Other: "#708090",
};

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

export default function BudgetScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { budget, transactions } = useFinance();
  const [monthlyIncome, setMonthlyIncome] = useState(
    budget?.monthlyIncomeBudget ? budget.monthlyIncomeBudget.toString() : ""
  );
  const [saving, setSaving] = useState(false);

  const totalIncome = budget?.totalIncome ?? 0;
  const totalSpend = budget?.totalSpending ?? 0;
  const remaining = totalIncome - totalSpend;
  const savingsRate = totalIncome > 0 ? ((remaining / totalIncome) * 100).toFixed(0) : "0";

  const categoryBreakdown = budget?.categoryBreakdown ?? [];
  const sortedCategories = [...categoryBreakdown].sort((a, b) => b.spent - a.spent);

  async function saveBudget() {
    if (!monthlyIncome) return;
    setSaving(true);
    try {
      await api.budget.set({ monthlyIncome: parseFloat(monthlyIncome), categoryBudgets: [] }, token);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: Colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 8) }]}>
        <TouchableOpacity onPress={() => router.back()}>
          <Feather name="arrow-left" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Budget Planner</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Overview */}
        <View style={styles.overviewCard}>
          <View style={styles.overviewRow}>
            <View style={styles.overviewItem}>
              <Text style={styles.overviewLabel}>Income</Text>
              <Text style={[styles.overviewValue, { color: Colors.primary }]}>{formatCurrency(totalIncome)}</Text>
            </View>
            <View style={styles.overviewDivider} />
            <View style={styles.overviewItem}>
              <Text style={styles.overviewLabel}>Spent</Text>
              <Text style={[styles.overviewValue, { color: Colors.red }]}>{formatCurrency(totalSpend)}</Text>
            </View>
            <View style={styles.overviewDivider} />
            <View style={styles.overviewItem}>
              <Text style={styles.overviewLabel}>Remaining</Text>
              <Text style={[styles.overviewValue, { color: remaining >= 0 ? Colors.primary : Colors.red }]}>
                {formatCurrency(remaining)}
              </Text>
            </View>
          </View>
          <View style={styles.budgetBarTrack}>
            <View style={[styles.budgetBarFill, {
              width: `${Math.min(100, totalIncome > 0 ? (totalSpend / totalIncome) * 100 : 0)}%` as any,
              backgroundColor: totalSpend > totalIncome ? Colors.red : Colors.primary,
            }]} />
          </View>
          <Text style={styles.savingsRate}>Savings rate: {savingsRate}%</Text>
        </View>

        {/* Set Income */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Monthly Budget Target</Text>
          <View style={styles.incomeRow}>
            <TextInput
              style={styles.incomeInput}
              placeholder="Monthly income / budget"
              placeholderTextColor={Colors.textMuted}
              keyboardType="decimal-pad"
              value={monthlyIncome}
              onChangeText={setMonthlyIncome}
            />
            <TouchableOpacity style={styles.saveBtn} onPress={saveBudget} disabled={saving}>
              <Text style={styles.saveBtnText}>{saving ? "..." : "Set"}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Category Breakdown */}
        {sortedCategories.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Spending by Category</Text>
            {sortedCategories.map(cat => {
              const color = CATEGORY_COLORS[cat.category] || Colors.textMuted;
              const pct = totalSpend > 0 ? (cat.spent / totalSpend) * 100 : 0;
              return (
                <View key={cat.category} style={styles.catRow}>
                  <View style={[styles.catDot, { backgroundColor: color }]} />
                  <Text style={styles.catName}>{cat.category}</Text>
                  <View style={styles.catBarTrack}>
                    <View style={[styles.catBarFill, { width: `${pct}%` as any, backgroundColor: color }]} />
                  </View>
                  <Text style={styles.catAmount}>{formatCurrency(cat.spent)}</Text>
                  <Text style={styles.catPct}>{pct.toFixed(0)}%</Text>
                </View>
              );
            })}
          </View>
        )}

        {/* Tips */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Budget Tips</Text>
          {[
            { icon: "percent", tip: "Follow the 50/30/20 rule: 50% needs, 30% wants, 20% savings" },
            { icon: "target", tip: "Set aside savings on payday before spending" },
            { icon: "alert-circle", tip: "Review subscriptions monthly to avoid bill creep" },
          ].map((item, i) => (
            <View key={i} style={styles.tipRow}>
              <View style={styles.tipIcon}>
                <Feather name={item.icon as any} size={14} color={Colors.primary} />
              </View>
              <Text style={styles.tipText}>{item.tip}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingBottom: 12 },
  title: { fontFamily: "Inter_700Bold", fontSize: 20, color: Colors.text },
  overviewCard: { marginHorizontal: 20, backgroundColor: Colors.card, borderRadius: 20, padding: 20, marginBottom: 20, borderWidth: 1, borderColor: Colors.border },
  overviewRow: { flexDirection: "row", marginBottom: 16 },
  overviewItem: { flex: 1, alignItems: "center" },
  overviewLabel: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textSecondary, marginBottom: 4 },
  overviewValue: { fontFamily: "Inter_700Bold", fontSize: 18 },
  overviewDivider: { width: 1, backgroundColor: Colors.border },
  budgetBarTrack: { height: 10, backgroundColor: Colors.border, borderRadius: 5, overflow: "hidden", marginBottom: 8 },
  budgetBarFill: { height: 10, borderRadius: 5 },
  savingsRate: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary, textAlign: "center" },
  section: { marginHorizontal: 20, backgroundColor: Colors.card, borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: Colors.border },
  sectionTitle: { fontFamily: "Inter_600SemiBold", fontSize: 16, color: Colors.text, marginBottom: 14 },
  incomeRow: { flexDirection: "row", gap: 10 },
  incomeInput: {
    flex: 1, backgroundColor: Colors.cardDarker, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12,
    fontFamily: "Inter_400Regular", fontSize: 16, color: Colors.text, borderWidth: 1, borderColor: Colors.border,
  },
  saveBtn: { backgroundColor: Colors.primary, borderRadius: 12, paddingHorizontal: 20, alignItems: "center", justifyContent: "center" },
  saveBtnText: { fontFamily: "Inter_700Bold", fontSize: 15, color: Colors.background },
  catRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
  catDot: { width: 10, height: 10, borderRadius: 5 },
  catName: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.text, width: 90 },
  catBarTrack: { flex: 1, height: 6, backgroundColor: Colors.border, borderRadius: 3, overflow: "hidden" },
  catBarFill: { height: 6, borderRadius: 3 },
  catAmount: { fontFamily: "Inter_600SemiBold", fontSize: 12, color: Colors.text, width: 58, textAlign: "right" },
  catPct: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.textSecondary, width: 28, textAlign: "right" },
  tipRow: { flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 12 },
  tipIcon: { width: 30, height: 30, borderRadius: 10, backgroundColor: `${Colors.primary}22`, alignItems: "center", justifyContent: "center", marginTop: 2 },
  tipText: { flex: 1, fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.textSecondary, lineHeight: 20 },
});
