import React, { useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Platform,
  Dimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { Feather, Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useFinance } from "@/context/FinanceContext";
import { useAuth } from "@/lib/auth";
import Colors from "@/constants/colors";

const { width } = Dimensions.get("window");

const CATEGORY_ICONS: Record<string, string> = {
  Food: "coffee",
  Groceries: "shopping-cart",
  Transport: "navigation",
  Gas: "droplet",
  Shopping: "shopping-bag",
  Entertainment: "play",
  Subscriptions: "repeat",
  Health: "heart",
  Education: "book",
  Travel: "map",
  Bills: "file-text",
  Rent: "home",
  Other: "more-horizontal",
};

const CATEGORY_COLORS: Record<string, string> = {
  Food: "#FF6B6B",
  Groceries: "#4ECDC4",
  Transport: "#45B7D1",
  Gas: "#FFA07A",
  Shopping: "#98D8C8",
  Entertainment: "#DDA0DD",
  Subscriptions: "#778899",
  Health: "#FF69B4",
  Education: "#87CEEB",
  Travel: "#20B2AA",
  Bills: "#F4A460",
  Rent: "#9370DB",
  Other: "#708090",
};

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(amount);
}

function HealthScoreRing({ score }: { score: number }) {
  const color = score >= 70 ? Colors.primary : score >= 40 ? Colors.gold : Colors.red;
  return (
    <View style={styles.scoreContainer}>
      <View style={[styles.scoreRing, { borderColor: color }]}>
        <Text style={[styles.scoreNumber, { color }]}>{score}</Text>
        <Text style={styles.scoreLabel}>/ 100</Text>
      </View>
      <Text style={styles.scoreTitle}>Financial Health</Text>
    </View>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const { transactions, goals, budget, isLoading, refetchAll, healthScore, monthlySpending, topCategories } = useFinance();
  const { user } = useAuth();
  const [refreshing, setRefreshing] = React.useState(false);

  const totalIncome = budget?.totalIncome ?? 0;
  const remaining = budget?.remaining ?? 0;
  const recentTransactions = transactions.slice(0, 5);

  async function onRefresh() {
    setRefreshing(true);
    refetchAll();
    setTimeout(() => setRefreshing(false), 1000);
  }

  const greeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  };

  return (
    <View style={[styles.container, { backgroundColor: Colors.background }]}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: tabBarHeight + 20 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      >
        {/* Header */}
        <View style={[styles.header, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 8) }]}>
          <View>
            <Text style={styles.greeting}>{greeting()},</Text>
            <Text style={styles.name}>{user?.firstName ?? "Saver"} 👋</Text>
          </View>
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); router.push("/add-transaction"); }}
          >
            <Feather name="plus" size={22} color={Colors.background} />
          </TouchableOpacity>
        </View>

        {/* Balance Card */}
        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>Total Balance</Text>
          <Text style={styles.balanceAmount}>{formatCurrency(totalIncome - monthlySpending)}</Text>
          <View style={styles.balanceRow}>
            <View style={styles.balanceStat}>
              <Feather name="arrow-up-circle" size={14} color={Colors.primary} />
              <Text style={styles.balanceStatLabel}>Income</Text>
              <Text style={styles.balanceStatValue}>{formatCurrency(totalIncome)}</Text>
            </View>
            <View style={styles.balanceDivider} />
            <View style={styles.balanceStat}>
              <Feather name="arrow-down-circle" size={14} color={Colors.red} />
              <Text style={styles.balanceStatLabel}>Spent</Text>
              <Text style={styles.balanceStatValue}>{formatCurrency(monthlySpending)}</Text>
            </View>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity
            style={styles.quickAction}
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); router.push("/add-transaction"); }}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: `${Colors.primary}22` }]}>
              <Feather name="plus-circle" size={22} color={Colors.primary} />
            </View>
            <Text style={styles.quickActionLabel}>Add</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.quickAction}
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); router.push("/receipt-scanner"); }}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: `${Colors.accent}22` }]}>
              <Feather name="camera" size={22} color={Colors.accent} />
            </View>
            <Text style={styles.quickActionLabel}>Scan</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.quickAction}
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); router.push("/monthly-payments"); }}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: `${Colors.gold}22` }]}>
              <Feather name="credit-card" size={22} color={Colors.gold} />
            </View>
            <Text style={styles.quickActionLabel}>Payments</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.quickAction}
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); router.push("/(tabs)/goals"); }}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: `${Colors.purple}22` }]}>
              <Feather name="target" size={22} color={Colors.purple} />
            </View>
            <Text style={styles.quickActionLabel}>Goals</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.quickAction}
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); router.push("/discounts"); }}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: "#E879F922" }]}>
              <Feather name="tag" size={22} color="#E879F9" />
            </View>
            <Text style={styles.quickActionLabel}>Deals</Text>
          </TouchableOpacity>
        </View>

        {/* Health Score */}
        <View style={styles.sectionRow}>
          <HealthScoreRing score={healthScore} />
          <View style={styles.goalsSummary}>
            <Text style={styles.sectionTitle}>Savings Goals</Text>
            {goals.slice(0, 3).map((goal: any) => (
              <View key={goal.id} style={styles.miniGoal}>
                <Text style={styles.miniGoalEmoji}>{goal.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.miniGoalTitle} numberOfLines={1}>{goal.title}</Text>
                  <View style={styles.miniGoalBar}>
                    <View
                      style={[styles.miniGoalFill, {
                        width: `${Math.min(100, (goal.currentAmount / Math.max(goal.targetAmount, 1)) * 100)}%` as any,
                      }]}
                    />
                  </View>
                </View>
                <Text style={styles.miniGoalPct}>{Math.round((goal.currentAmount / Math.max(goal.targetAmount, 1)) * 100)}%</Text>
              </View>
            ))}
            {goals.length === 0 && (
              <TouchableOpacity onPress={() => router.push("/(tabs)/goals")}>
                <Text style={styles.emptyGoal}>+ Create your first goal</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Spending by Category */}
        {topCategories.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Top Spending</Text>
            {topCategories.map((cat) => (
              <View key={cat.category} style={styles.categoryRow}>
                <View style={[styles.categoryDot, { backgroundColor: CATEGORY_COLORS[cat.category] || Colors.textMuted }]} />
                <Text style={styles.categoryName}>{cat.category}</Text>
                <View style={styles.categoryBarTrack}>
                  <View style={[styles.categoryBarFill, { width: `${cat.percent}%` as any, backgroundColor: CATEGORY_COLORS[cat.category] || Colors.textMuted }]} />
                </View>
                <Text style={styles.categoryAmount}>{formatCurrency(cat.amount)}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Recent Transactions */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent</Text>
            <TouchableOpacity onPress={() => router.push("/(tabs)/transactions")}>
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          </View>
          {recentTransactions.length === 0 && (
            <View style={styles.emptyState}>
              <Feather name="credit-card" size={32} color={Colors.textMuted} />
              <Text style={styles.emptyText}>No transactions yet</Text>
              <TouchableOpacity onPress={() => router.push("/add-transaction")}>
                <Text style={styles.emptyAction}>Add your first transaction</Text>
              </TouchableOpacity>
            </View>
          )}
          {recentTransactions.map((txn: any) => (
            <View key={txn.id} style={styles.txnRow}>
              <View style={[styles.txnIcon, { backgroundColor: `${CATEGORY_COLORS[txn.category] || Colors.textMuted}22` }]}>
                <Feather name={(CATEGORY_ICONS[txn.category] || "circle") as any} size={16} color={CATEGORY_COLORS[txn.category] || Colors.textMuted} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.txnMerchant} numberOfLines={1}>{txn.merchant}</Text>
                <Text style={styles.txnCategory}>{txn.category}</Text>
              </View>
              <Text style={[styles.txnAmount, { color: txn.type === "income" ? Colors.primary : Colors.text }]}>
                {txn.type === "income" ? "+" : "-"}{formatCurrency(txn.amount)}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  greeting: { fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.textSecondary },
  name: { fontFamily: "Inter_700Bold", fontSize: 22, color: Colors.text, marginTop: 2 },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  balanceCard: {
    marginHorizontal: 20,
    backgroundColor: Colors.card,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 16,
  },
  balanceLabel: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary, marginBottom: 6 },
  balanceAmount: { fontFamily: "Inter_700Bold", fontSize: 36, color: Colors.text, marginBottom: 16 },
  balanceRow: { flexDirection: "row", alignItems: "center" },
  balanceStat: { flex: 1, alignItems: "center", gap: 4 },
  balanceDivider: { width: 1, height: 32, backgroundColor: Colors.border },
  balanceStatLabel: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.textSecondary },
  balanceStatValue: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.text },
  quickActions: {
    flexDirection: "row",
    paddingHorizontal: 20,
    gap: 12,
    marginBottom: 20,
  },
  quickAction: { flex: 1, alignItems: "center", gap: 6 },
  quickActionIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  quickActionLabel: { fontFamily: "Inter_500Medium", fontSize: 11, color: Colors.textSecondary },
  sectionRow: {
    flexDirection: "row",
    marginHorizontal: 20,
    gap: 16,
    marginBottom: 20,
  },
  scoreContainer: { alignItems: "center", gap: 8 },
  scoreRing: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 4,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.card,
  },
  scoreNumber: { fontFamily: "Inter_700Bold", fontSize: 26 },
  scoreLabel: { fontFamily: "Inter_400Regular", fontSize: 10, color: Colors.textSecondary },
  scoreTitle: { fontFamily: "Inter_500Medium", fontSize: 11, color: Colors.textSecondary },
  goalsSummary: { flex: 1, gap: 8 },
  miniGoal: { flexDirection: "row", alignItems: "center", gap: 8 },
  miniGoalEmoji: { fontSize: 16 },
  miniGoalTitle: { fontFamily: "Inter_500Medium", fontSize: 12, color: Colors.text, marginBottom: 4 },
  miniGoalBar: { height: 4, backgroundColor: Colors.border, borderRadius: 2, overflow: "hidden" },
  miniGoalFill: { height: 4, backgroundColor: Colors.primary, borderRadius: 2 },
  miniGoalPct: { fontFamily: "Inter_600SemiBold", fontSize: 11, color: Colors.textSecondary, width: 30, textAlign: "right" },
  emptyGoal: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.primary },
  section: {
    marginHorizontal: 20,
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  sectionTitle: { fontFamily: "Inter_600SemiBold", fontSize: 16, color: Colors.text, marginBottom: 12 },
  seeAll: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.primary },
  categoryRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  categoryDot: { width: 8, height: 8, borderRadius: 4 },
  categoryName: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.text, width: 80 },
  categoryBarTrack: { flex: 1, height: 6, backgroundColor: Colors.border, borderRadius: 3, overflow: "hidden" },
  categoryBarFill: { height: 6, borderRadius: 3 },
  categoryAmount: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.text, width: 60, textAlign: "right" },
  txnRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 },
  txnIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  txnMerchant: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.text },
  txnCategory: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textSecondary, marginTop: 1 },
  txnAmount: { fontFamily: "Inter_700Bold", fontSize: 14 },
  emptyState: { alignItems: "center", gap: 8, paddingVertical: 20 },
  emptyText: { fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.textSecondary },
  emptyAction: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.primary },
});
