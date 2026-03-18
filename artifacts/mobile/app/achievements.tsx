import React, { useMemo } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useFinance } from "@/context/FinanceContext";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import Colors from "@/constants/colors";

interface Achievement {
  id: string;
  emoji: string;
  title: string;
  description: string;
  category: string;
  color: string;
  unlocked: boolean;
  progress?: number;
  maxProgress?: number;
}

function computeAchievements(transactions: any[], goals: any[], cards: any[], budget: any): Achievement[] {
  const txCount = transactions.filter(t => t.type !== "income").length;
  const incomeTxCount = transactions.filter(t => t.type === "income").length;
  const totalSaved = goals.reduce((s: number, g: any) => s + g.currentAmount, 0);
  const completedGoals = goals.filter((g: any) => g.currentAmount >= g.targetAmount);
  const totalIncome = budget?.totalIncome ?? 0;
  const totalSpent = transactions.filter(t => t.type !== "income").reduce((s: number, t: any) => s + Number(t.amount), 0);
  const savingsRate = totalIncome > 0 ? (totalIncome - totalSpent) / totalIncome : 0;
  const subCount = transactions.filter(t => t.category === "Subscriptions").length;

  const all: Achievement[] = [
    // Getting started
    {
      id: "first_txn", emoji: "🎉", title: "First Step",
      description: "Log your very first expense", category: "Getting Started",
      color: Colors.primary, unlocked: txCount >= 1,
      progress: Math.min(txCount, 1), maxProgress: 1,
    },
    {
      id: "ten_txns", emoji: "📝", title: "Building Habits",
      description: "Log 10 expenses", category: "Getting Started",
      color: Colors.primary, unlocked: txCount >= 10,
      progress: Math.min(txCount, 10), maxProgress: 10,
    },
    {
      id: "fifty_txns", emoji: "💪", title: "Committed Tracker",
      description: "Log 50 expenses", category: "Getting Started",
      color: Colors.primary, unlocked: txCount >= 50,
      progress: Math.min(txCount, 50), maxProgress: 50,
    },

    // Savings
    {
      id: "first_goal", emoji: "🎯", title: "Dreamer",
      description: "Create your first savings goal", category: "Savings",
      color: Colors.gold, unlocked: goals.length >= 1,
      progress: Math.min(goals.length, 1), maxProgress: 1,
    },
    {
      id: "saved_100", emoji: "💰", title: "Century Club",
      description: "Save $100 across all goals", category: "Savings",
      color: Colors.gold, unlocked: totalSaved >= 100,
      progress: Math.round(Math.min(totalSaved, 100)), maxProgress: 100,
    },
    {
      id: "saved_500", emoji: "🏆", title: "High Roller",
      description: "Save $500 across all goals", category: "Savings",
      color: Colors.gold, unlocked: totalSaved >= 500,
      progress: Math.round(Math.min(totalSaved, 500)), maxProgress: 500,
    },
    {
      id: "saved_1000", emoji: "🦄", title: "Grand Saver",
      description: "Save $1,000 across all goals", category: "Savings",
      color: Colors.gold, unlocked: totalSaved >= 1000,
      progress: Math.round(Math.min(totalSaved, 1000)), maxProgress: 1000,
    },
    {
      id: "goal_done", emoji: "✅", title: "Goal Crusher",
      description: "Complete your first savings goal", category: "Savings",
      color: Colors.primary, unlocked: completedGoals.length >= 1,
      progress: Math.min(completedGoals.length, 1), maxProgress: 1,
    },
    {
      id: "multi_goals", emoji: "🎪", title: "Multi-Tasker",
      description: "Have 3+ active savings goals at once", category: "Savings",
      color: Colors.purple, unlocked: goals.length >= 3,
      progress: Math.min(goals.length, 3), maxProgress: 3,
    },

    // Budget & income
    {
      id: "budget_set", emoji: "📊", title: "Budget Boss",
      description: "Set up your monthly budget", category: "Budgeting",
      color: "#38BDF8", unlocked: totalIncome > 0,
      progress: totalIncome > 0 ? 1 : 0, maxProgress: 1,
    },
    {
      id: "good_saver", emoji: "🧘", title: "Budget Zen",
      description: "Maintain a 20%+ savings rate", category: "Budgeting",
      color: Colors.primary, unlocked: savingsRate >= 0.2,
      progress: Math.round(savingsRate * 100), maxProgress: 20,
    },
    {
      id: "income_tracked", emoji: "💵", title: "Income Aware",
      description: "Log your first income", category: "Budgeting",
      color: Colors.primary, unlocked: incomeTxCount >= 1,
      progress: Math.min(incomeTxCount, 1), maxProgress: 1,
    },

    // Cards
    {
      id: "first_card", emoji: "💳", title: "Card Collector",
      description: "Add your first card to the wallet", category: "Cards",
      color: "#E879F9", unlocked: cards.length >= 1,
      progress: Math.min(cards.length, 1), maxProgress: 1,
    },
    {
      id: "multi_cards", emoji: "👛", title: "Wallet Pro",
      description: "Add 3+ cards to your wallet", category: "Cards",
      color: "#E879F9", unlocked: cards.length >= 3,
      progress: Math.min(cards.length, 3), maxProgress: 3,
    },

    // Subscriptions
    {
      id: "sub_aware", emoji: "📺", title: "Subscription Aware",
      description: "Track 3+ subscription payments", category: "Smart Money",
      color: Colors.red, unlocked: subCount >= 3,
      progress: Math.min(subCount, 3), maxProgress: 3,
    },
  ];

  return all;
}

function AchievementCard({ a }: { a: Achievement }) {
  return (
    <View style={[styles.card, !a.unlocked && styles.cardLocked]}>
      <View style={[styles.badgeCircle, { backgroundColor: a.unlocked ? `${a.color}20` : `${Colors.border}50` }]}>
        <Text style={[styles.badgeEmoji, { opacity: a.unlocked ? 1 : 0.3 }]}>{a.emoji}</Text>
        {a.unlocked && (
          <View style={[styles.unlockedDot, { backgroundColor: a.color }]} />
        )}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.cardTitle, !a.unlocked && { color: Colors.textMuted }]}>{a.title}</Text>
        <Text style={styles.cardDesc}>{a.description}</Text>
        {a.maxProgress && a.maxProgress > 1 && (
          <View style={{ marginTop: 6 }}>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, {
                width: `${Math.min(100, (a.progress ?? 0) / a.maxProgress * 100)}%` as any,
                backgroundColor: a.unlocked ? a.color : Colors.textMuted,
              }]} />
            </View>
            <Text style={styles.progressText}>{a.progress} / {a.maxProgress}</Text>
          </View>
        )}
      </View>
      {a.unlocked
        ? <View style={[styles.checkBadge, { backgroundColor: a.color }]}><Feather name="check" size={12} color="#fff" /></View>
        : <Feather name="lock" size={16} color={Colors.textMuted} />
      }
    </View>
  );
}

export default function AchievementsScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { transactions, goals, budget } = useFinance();
  const { data: cards = [] } = useQuery({ queryKey: ["cards"], queryFn: () => api.cards.list(token), enabled: !!token });

  const achievements = useMemo(() => computeAchievements(transactions, goals, cards, budget), [transactions, goals, cards, budget]);
  const unlocked = achievements.filter(a => a.unlocked).length;
  const categories = [...new Set(achievements.map(a => a.category))];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Achievements</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Summary */}
        <View style={styles.summary}>
          <View style={styles.summaryLeft}>
            <Text style={styles.summaryBig}>{unlocked}</Text>
            <Text style={styles.summaryLabel}>of {achievements.length} unlocked</Text>
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.summaryBar}>
              <View style={[styles.summaryFill, { width: `${(unlocked / achievements.length) * 100}%` as any }]} />
            </View>
            <Text style={styles.summaryPct}>{Math.round((unlocked / achievements.length) * 100)}% complete</Text>
          </View>
        </View>

        {/* Unlocked row */}
        {unlocked > 0 && (
          <View style={styles.unlockedRow}>
            {achievements.filter(a => a.unlocked).map(a => (
              <View key={a.id} style={[styles.miniEmoji, { backgroundColor: `${a.color}20` }]}>
                <Text style={{ fontSize: 20 }}>{a.emoji}</Text>
              </View>
            ))}
          </View>
        )}

        {/* By category */}
        {categories.map(cat => (
          <View key={cat} style={styles.section}>
            <Text style={styles.sectionTitle}>{cat}</Text>
            <View style={styles.achievementList}>
              {achievements.filter(a => a.category === cat).map(a => (
                <AchievementCard key={a.id} a={a} />
              ))}
            </View>
          </View>
        ))}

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

  summary: { flexDirection: "row", alignItems: "center", gap: 16, marginHorizontal: 20, backgroundColor: Colors.card, borderRadius: 18, padding: 20, marginBottom: 16, borderWidth: 1, borderColor: Colors.border },
  summaryLeft: { alignItems: "center", minWidth: 60 },
  summaryBig: { fontFamily: "Inter_700Bold", fontSize: 40, color: Colors.primary },
  summaryLabel: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textMuted, textAlign: "center" },
  summaryBar: { height: 8, backgroundColor: Colors.border, borderRadius: 4, overflow: "hidden", marginBottom: 6 },
  summaryFill: { height: 8, backgroundColor: Colors.primary, borderRadius: 4 },
  summaryPct: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.textSecondary },

  unlockedRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: 20, marginBottom: 20 },
  miniEmoji: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },

  section: { marginHorizontal: 20, marginBottom: 24 },
  sectionTitle: { fontFamily: "Inter_700Bold", fontSize: 15, color: Colors.text, marginBottom: 12 },
  achievementList: { gap: 10 },

  card: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: Colors.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: Colors.border },
  cardLocked: { opacity: 0.55 },
  badgeCircle: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  badgeEmoji: { fontSize: 26 },
  unlockedDot: { position: "absolute", bottom: 2, right: 2, width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: Colors.card },
  cardTitle: { fontFamily: "Inter_700Bold", fontSize: 14, color: Colors.text, marginBottom: 3 },
  cardDesc: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textSecondary },
  progressTrack: { height: 4, backgroundColor: Colors.border, borderRadius: 2, overflow: "hidden" },
  progressFill: { height: 4, borderRadius: 2 },
  progressText: { fontFamily: "Inter_400Regular", fontSize: 10, color: Colors.textMuted, marginTop: 3 },
  checkBadge: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
});
