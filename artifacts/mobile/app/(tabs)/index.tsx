import React, { useMemo } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, Platform, Dimensions, Animated, ImageBackground,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather, Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useFinance } from "@/context/FinanceContext";
import { useAuth } from "@/lib/auth";
import { useLanguage } from "@/context/LanguageContext";
import { useBackground } from "@/context/BackgroundContext";
import { SpendingDonut, SpendingDonutLegend } from "@/components/SpendingDonut";
import { WeeklyBar, buildWeeklyData } from "@/components/WeeklyBar";
import Colors from "@/constants/colors";
import { useTabBarHeight } from "@/hooks/use-tab-bar-height";

const { width } = Dimensions.get("window");

const CATEGORY_COLORS: Record<string, string> = {
  Food: "#FF6B6B", Groceries: "#4ECDC4", Transport: "#45B7D1",
  Gas: "#FFA07A", Shopping: "#98D8C8", Entertainment: "#DDA0DD",
  Subscriptions: "#778899", Health: "#FF69B4", Education: "#87CEEB",
  Travel: "#20B2AA", Bills: "#F4A460", Rent: "#9370DB", Other: "#708090",
};
const CATEGORY_ICONS: Record<string, string> = {
  Food: "coffee", Groceries: "shopping-cart", Transport: "navigation",
  Gas: "droplet", Shopping: "shopping-bag", Entertainment: "play",
  Subscriptions: "repeat", Health: "heart", Education: "book",
  Travel: "map", Bills: "file-text", Rent: "home", Other: "more-horizontal",
};

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

function tap() { if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }

const DAILY_TIPS = [
  "Automate savings transfers on payday — what you don't see, you don't spend.",
  "The 24-hour rule: wait a day before any unplanned purchase over $30.",
  "Try a no-spend day this week. It adds up fast.",
  "Review your subscriptions monthly. Cancel what you haven't used in 30 days.",
  "Cook one extra meal at home this week. It saves more than you think.",
  "Round up every purchase mentally and count the 'spare change' as savings.",
  "Your hourly wage is your benchmark. Ask: 'Is this worth X hours of work?'",
  "Pay yourself first — transfer to savings before spending anything else.",
  "A $5/day habit costs $1,825 per year. Is it worth it?",
  "Check your bank balance every morning. Awareness is half the battle.",
  "Buy generic for basics: cleaning, grains, medication. Same quality, 40% cheaper.",
  "Unsubscribe from retail emails. Out of sight = out of cart.",
  "Meal-prep Sundays can cut your food spend by 30%.",
  "Set a monthly fun-money budget. Guilt-free spending within limits, zero guilt.",
  "Compare annual costs, not monthly. $15/month = $180/year changes the math.",
  "Negotiate recurring bills once a year — internet, insurance, phone.",
  "Use the 50/30/20 rule: 50% needs, 30% wants, 20% savings.",
  "Emergency fund goal: 3–6 months of living expenses.",
  "High-interest debt costs more than any investment earns. Pay it first.",
  "Bring lunch to work just twice a week. That's ~$1,000 saved per year.",
  "Track spending for 30 days straight — patterns you didn't know about will appear.",
  "Shop with a list and never while hungry.",
  "Credit card rewards are only valuable if you pay the full balance monthly.",
  "Buying in bulk only saves money on things you actually use.",
  "Set a savings goal with a deadline. Goals without deadlines are just wishes.",
  "Your net worth is assets minus liabilities. Know both numbers.",
  "Every $100 saved at 7% returns doubles in ~10 years.",
  "The best financial app is the one you actually open every day.",
  "Small, consistent actions compound over time. Start today.",
  "Financial freedom isn't about how much you earn — it's about what you keep.",
];

function getDailyTip(): string {
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
  return DAILY_TIPS[dayOfYear % DAILY_TIPS.length];
}

type PersonalityType = { label: string; emoji: string; color: string; desc: string; tips: string[] };

function computePersonality(transactions: any[], monthlySpending: number, budget: any): PersonalityType {
  const totalIncome = budget?.totalIncome ?? 0;
  const txns = transactions.filter(t => t.type !== "income");
  const subTotal = txns.filter(t => t.category === "Subscriptions").reduce((s: number, t: any) => s + Number(t.amount), 0);
  const foodTotal = txns.filter(t => t.category === "Food" || t.category === "Groceries").reduce((s: number, t: any) => s + Number(t.amount), 0);
  const shoppingTotal = txns.filter(t => t.category === "Shopping").reduce((s: number, t: any) => s + Number(t.amount), 0);
  const savingsRate = totalIncome > 0 ? (totalIncome - monthlySpending) / totalIncome : 0;
  const smallTxns = txns.filter(t => Number(t.amount) < 20).length;

  if (txns.length === 0) {
    return { label: "New Explorer", emoji: "🧭", color: Colors.primary, desc: "You're just getting started. Every tracking habit begins with step one.", tips: ["Log your first expense today", "Set up a monthly budget", "Create your first savings goal"] };
  }
  if (subTotal > monthlySpending * 0.3) {
    return { label: "Subscription Heavy", emoji: "📺", color: Colors.accent, desc: "A big chunk of your spending goes to recurring subscriptions.", tips: ["Review which subs you actually use", "Consider annual plans (20% cheaper)", "Cancel at least one unused service"] };
  }
  if (savingsRate >= 0.25) {
    return { label: "Steady Saver", emoji: "🏆", color: Colors.gold, desc: "You're consistently spending well below your income. Keep it up!", tips: ["Invest your surplus in index funds", "Increase your goal targets", "Explore high-yield savings accounts"] };
  }
  if (shoppingTotal > monthlySpending * 0.35) {
    return { label: "Impulse Spender", emoji: "🛍️", color: "#E879F9", desc: "Shopping is your biggest category. Small purchases add up fast.", tips: ["Try the 24-hour rule before buying", "Unsubscribe from retail emails", "Set a shopping budget limit"] };
  }
  if (foodTotal > monthlySpending * 0.4) {
    return { label: "Food Lover", emoji: "🍕", color: "#FF6B6B", desc: "You love eating out — that's great, but it's your top spend category.", tips: ["Meal prep 2 days a week", "Try cooking one restaurant dish at home", "Set a monthly dining budget"] };
  }
  if (smallTxns > txns.length * 0.7) {
    return { label: "Micro Spender", emoji: "☕", color: "#38BDF8", desc: "Lots of small purchases are draining your budget without you noticing.", tips: ["Track all purchases for 7 days", "Apply the latte factor: cut one daily habit", "Batch errands to reduce impulse stops"] };
  }
  if (savingsRate < 0 || monthlySpending > totalIncome) {
    return { label: "Overspender", emoji: "🔴", color: Colors.red, desc: "You're spending more than you earn this month. Let's fix that.", tips: ["Identify your top 3 expenses to cut", "Set a strict daily spending cap", "Review and cancel non-essential subs"] };
  }
  return { label: "Budget Explorer", emoji: "📊", color: Colors.primary, desc: "Your spending is balanced. Optimize further with smarter habits.", tips: ["Try saving 1% more each month", "Open a dedicated savings account", "Automate transfers on payday"] };
}

function PersonalityCard({ p, onWhatIf }: { p: PersonalityType; onWhatIf: () => void }) {
  return (
    <View style={[styles.personalityCard, { borderColor: `${p.color}40` }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 10 }}>
        <View style={[styles.personalityBadge, { backgroundColor: `${p.color}20` }]}>
          <Text style={{ fontSize: 28 }}>{p.emoji}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.personalityLabel}>Your Spending Personality</Text>
          <Text style={[styles.personalityTitle, { color: p.color }]}>{p.label}</Text>
        </View>
        <TouchableOpacity onPress={() => { tap(); onWhatIf(); }} style={[styles.whatIfBtn, { borderColor: `${p.color}40` }]}>
          <Feather name="zap" size={12} color={p.color} />
          <Text style={[styles.whatIfText, { color: p.color }]}>What if?</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.personalityDesc}>{p.desc}</Text>
      <View style={styles.personalityTips}>
        {p.tips.map((tip, i) => (
          <View key={i} style={styles.personalityTip}>
            <View style={[styles.tipDot, { backgroundColor: p.color }]} />
            <Text style={styles.tipText}>{tip}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function DailyTipCard({ tip }: { tip: string }) {
  return (
    <View style={styles.tipCard}>
      <View style={styles.tipCardLeft}>
        <Text style={styles.tipCardEmoji}>💡</Text>
        <View>
          <Text style={styles.tipCardLabel}>Daily Money Tip</Text>
          <Text style={styles.tipCardDate}>{new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}</Text>
        </View>
      </View>
      <Text style={styles.tipCardText}>{tip}</Text>
    </View>
  );
}

function HealthRing({ score }: { score: number }) {
  const color = score >= 70 ? Colors.primary : score >= 40 ? Colors.gold : Colors.red;
  const label = score >= 70 ? "Great" : score >= 40 ? "Fair" : "Needs work";
  return (
    <View style={styles.scoreContainer}>
      <View style={[styles.scoreRing, { borderColor: color }]}>
        <Text style={[styles.scoreNumber, { color }]}>{score}</Text>
        <Text style={styles.scoreLabel}>/ 100</Text>
      </View>
      <Text style={styles.scoreTitle}>Financial{"\n"}Health</Text>
      <View style={[styles.scoreBadge, { backgroundColor: `${color}20` }]}>
        <Text style={[styles.scoreBadgeText, { color }]}>{label}</Text>
      </View>
    </View>
  );
}

function InsightCard({ emoji, title, body, color, action, onAction }: {
  emoji: string; title: string; body: string;
  color: string; action?: string; onAction?: () => void;
}) {
  return (
    <View style={[styles.insightCard, { borderLeftColor: color }]}>
      <Text style={styles.insightEmoji}>{emoji}</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.insightTitle}>{title}</Text>
        <Text style={styles.insightBody}>{body}</Text>
        {action && onAction && (
          <TouchableOpacity onPress={() => { tap(); onAction(); }} style={[styles.insightAction, { backgroundColor: `${color}18` }]}>
            <Text style={[styles.insightActionText, { color }]}>{action}</Text>
            <Feather name="arrow-right" size={12} color={color} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

function computeInsights(transactions: any[], goals: any[], budget: any, monthlySpending: number) {
  const insights: any[] = [];
  const now = new Date();
  const thisMonth = now.getMonth();
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  const monthTxns = transactions.filter(t => {
    const d = new Date(t.date || t.createdAt);
    return d.getMonth() === thisMonth && t.type !== "income";
  });
  const lastMonthTxns = transactions.filter(t => {
    const d = new Date(t.date || t.createdAt);
    return d.getMonth() === lastMonth.getMonth() && t.type !== "income";
  });

  // Category spikes vs last month
  const catThis: Record<string, number> = {};
  const catLast: Record<string, number> = {};
  monthTxns.forEach(t => { catThis[t.category] = (catThis[t.category] || 0) + Number(t.amount); });
  lastMonthTxns.forEach(t => { catLast[t.category] = (catLast[t.category] || 0) + Number(t.amount); });
  const spikes = Object.entries(catThis)
    .map(([cat, amt]) => ({ cat, amt, last: catLast[cat] || 0 }))
    .filter(s => s.last > 0 && s.amt > s.last * 1.2)
    .sort((a, b) => (b.amt - b.last) / b.last - (a.amt - a.last) / a.last);

  if (spikes.length > 0) {
    const { cat, amt, last } = spikes[0];
    const pct = Math.round(((amt - last) / last) * 100);
    insights.push({
      emoji: "📈", color: Colors.red,
      title: `${cat} spending is up ${pct}%`,
      body: `You spent ${formatCurrency(amt)} on ${cat} this month vs ${formatCurrency(last)} last month.`,
      action: "Track expenses", onAction: () => router.push("/(tabs)/transactions"),
    });
  }

  // Budget progress
  const totalBudget = budget?.totalIncome ?? 0;
  if (totalBudget > 0 && monthlySpending > 0) {
    const pct = Math.round((monthlySpending / totalBudget) * 100);
    if (pct >= 90) {
      insights.push({
        emoji: "⚠️", color: Colors.red,
        title: `You've used ${pct}% of your budget`,
        body: `Only ${formatCurrency(Math.max(0, totalBudget - monthlySpending))} left for the rest of the month.`,
        action: "Review budget", onAction: () => router.push("/budget"),
      });
    } else if (pct < 60) {
      const daysLeft = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate();
      const projectedSaving = totalBudget - monthlySpending;
      insights.push({
        emoji: "🎉", color: Colors.primary,
        title: `You're on track to save ${formatCurrency(projectedSaving)}`,
        body: `${daysLeft} days left in the month and you've only used ${pct}% of your budget. Keep it up!`,
        action: "Set a savings goal", onAction: () => router.push("/(tabs)/goals"),
      });
    }
  }

  // Goal almost done
  const nearGoal = goals.find((g: any) => {
    const pct = g.currentAmount / Math.max(g.targetAmount, 1);
    return pct >= 0.8 && pct < 1;
  });
  if (nearGoal) {
    const pct = Math.round((nearGoal.currentAmount / nearGoal.targetAmount) * 100);
    insights.push({
      emoji: "🎯", color: Colors.primary,
      title: `${pct}% to "${nearGoal.title}"!`,
      body: `You need just ${formatCurrency(nearGoal.targetAmount - nearGoal.currentAmount)} more. You're almost there!`,
      action: "Add funds", onAction: () => router.push("/(tabs)/goals"),
    });
  }

  // Subscriptions total
  const subTotal = monthTxns.filter(t => t.category === "Subscriptions").reduce((s: number, t: any) => s + Number(t.amount), 0);
  if (subTotal > 30) {
    insights.push({
      emoji: "💡", color: Colors.gold,
      title: `You're spending ${formatCurrency(subTotal)} on subscriptions`,
      body: `That's ${formatCurrency(subTotal * 12)}/year. Review which ones you actually use.`,
      action: "Check subscriptions", onAction: () => router.push("/subscriptions"),
    });
  }

  // Welcome for new users
  if (transactions.length === 0) {
    insights.push({
      emoji: "👋", color: Colors.primary,
      title: "Welcome to SmartMoney!",
      body: "Track your first expense to unlock spending insights, charts, and AI coaching.",
      action: "Add first transaction", onAction: () => router.push("/add-transaction"),
    });
  }

  return insights.slice(0, 3);
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const tabBarHeight = useTabBarHeight();
  const { transactions, filteredTransactions, goals, budget, isLoading, refetchAll, healthScore, monthlySpending, topCategories, activeCardId } = useFinance();
  const { user } = useAuth();
  const [refreshing, setRefreshing] = React.useState(false);

  const totalIncome = budget?.totalIncome ?? 0;
  const balance = totalIncome - monthlySpending;
  const recentTransactions = filteredTransactions.slice(0, 5);

  const weeklyData = useMemo(() => buildWeeklyData(transactions), [transactions]);
  const donutData = useMemo(() =>
    topCategories.slice(0, 5).map((c: any) => ({
      label: c.category,
      value: c.amount,
      color: CATEGORY_COLORS[c.category] || Colors.textMuted,
    })),
    [topCategories]
  );
  const donutTotal = useMemo(() => donutData.reduce((s: number, d: any) => s + d.value, 0), [donutData]);
  const insights = useMemo(() => computeInsights(transactions, goals, budget, monthlySpending), [transactions, goals, budget, monthlySpending]);
  const personality = useMemo(() => computePersonality(transactions, monthlySpending, budget), [transactions, monthlySpending, budget]);
  const dailyTip = useMemo(() => getDailyTip(), []);

  async function onRefresh() {
    setRefreshing(true);
    refetchAll();
    setTimeout(() => setRefreshing(false), 1000);
  }

  const { lang } = useLanguage();
  const { currentSource } = useBackground();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? (lang === "es" ? "Buenos días" : "Good morning") : hour < 17 ? (lang === "es" ? "Buenas tardes" : "Good afternoon") : (lang === "es" ? "Buenas noches" : "Good evening");
  const name = user?.firstName ?? "Saver";
  const budgetPct = totalIncome > 0 ? Math.min(1, monthlySpending / totalIncome) : 0;
  const budgetColor = budgetPct >= 0.9 ? Colors.red : budgetPct >= 0.7 ? Colors.gold : Colors.primary;

  const content = (
    <>
      {currentSource && <View style={{ ...StyleSheet.absoluteFillObject, backgroundColor: Colors.background, opacity: 0.78 }} />}
      <ScrollView
        contentContainerStyle={{ paddingBottom: tabBarHeight + 20 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing || isLoading} onRefresh={onRefresh} tintColor={Colors.primary} />}
      >
        {/* Header */}
        <View style={[styles.header, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 8) }]}>
          <View>
            <Text style={styles.greeting}>{greeting},</Text>
            <Text style={styles.name}>{name} 👋</Text>
          </View>
          <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
            <TouchableOpacity style={styles.aiBtn} onPress={() => { tap(); router.push("/(tabs)/ai"); }}>
              <Ionicons name="sparkles" size={16} color={Colors.primary} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.addBtn} onPress={() => { tap(); router.push("/add-transaction"); }}>
              <Feather name="plus" size={22} color={Colors.background} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.avatarBtn} onPress={() => { tap(); router.push("/control-hub"); }}>
              <Text style={styles.avatarBtnText}>{(user?.firstName ?? user?.email ?? "U")[0]?.toUpperCase()}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Card Filter Banner */}
        {activeCardId && (
          <TouchableOpacity style={styles.cardFilterBanner} onPress={() => { tap(); router.push("/control-hub"); }}>
            <Feather name="credit-card" size={14} color={Colors.primary} />
            <Text style={styles.cardFilterText}>
              {lang === "es" ? "Filtrando por tarjeta" : "Filtering by card"} — {lang === "es" ? "Toca para cambiar" : "tap to change"}
            </Text>
            <View style={styles.cardFilterClear}>
              <Text style={styles.cardFilterClearText}>✕</Text>
            </View>
          </TouchableOpacity>
        )}

        {/* Balance Card */}
        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>Total Balance</Text>
          <Text style={[styles.balanceAmount, { color: balance < 0 ? Colors.red : Colors.text }]}>
            {formatCurrency(balance)}
          </Text>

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
            <View style={styles.balanceDivider} />
            <View style={styles.balanceStat}>
              <Feather name="target" size={14} color={Colors.gold} />
              <Text style={styles.balanceStatLabel}>Goals</Text>
              <Text style={styles.balanceStatValue}>{goals.length}</Text>
            </View>
          </View>

          {/* Budget progress bar */}
          {totalIncome > 0 && (
            <View style={{ marginTop: 14 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}>
                <Text style={styles.budgetLabel}>Budget used</Text>
                <Text style={[styles.budgetPct, { color: budgetColor }]}>{Math.round(budgetPct * 100)}%</Text>
              </View>
              <View style={styles.budgetTrack}>
                <View style={[styles.budgetFill, { width: `${Math.min(100, budgetPct * 100)}%` as any, backgroundColor: budgetColor }]} />
              </View>
            </View>
          )}
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          {[
            { icon: "plus-circle", label: "Add", color: Colors.primary, route: "/add-transaction" },
            { icon: "camera", label: "Scan", color: Colors.accent, route: "/receipt-scanner" },
            { icon: "credit-card", label: "Cards", color: "#38BDF8", route: "/cards" },
            { icon: "target", label: "Goals", color: Colors.purple, route: "/(tabs)/goals" },
            { icon: "tag", label: "Deals", color: "#E879F9", route: "/discounts" },
          ].map(a => (
            <TouchableOpacity key={a.label} style={styles.quickAction}
              onPress={() => { tap(); router.push(a.route as any); }}>
              <View style={[styles.quickActionIcon, { backgroundColor: `${a.color}22` }]}>
                <Feather name={a.icon as any} size={20} color={a.color} />
              </View>
              <Text style={styles.quickActionLabel}>{a.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Spending Personality */}
        <View style={styles.sectionPad}>
          <PersonalityCard p={personality} onWhatIf={() => router.push("/what-if")} />
        </View>

        {/* Daily Money Tip */}
        <View style={styles.sectionPad}>
          <DailyTipCard tip={dailyTip} />
        </View>

        {/* AI Insights */}
        {insights.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="sparkles" size={16} color={Colors.primary} />
              <Text style={styles.sectionTitle}>AI Insights</Text>
            </View>
            <View style={{ gap: 10 }}>
              {insights.map((ins, i) => (
                <InsightCard key={i} {...ins} />
              ))}
            </View>
          </View>
        )}

        {/* Spending Breakdown + Health Score */}
        <View style={styles.rowSection}>
          {/* Donut Chart */}
          <View style={[styles.card, { flex: 1.3 }]}>
            <Text style={styles.cardTitle}>Spending</Text>
            {donutData.length > 0 ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <SpendingDonut data={donutData} total={donutTotal} size={110} />
                <SpendingDonutLegend data={donutData} total={donutTotal} />
              </View>
            ) : (
              <View style={styles.emptyMini}>
                <Text style={{ fontSize: 28 }}>📊</Text>
                <Text style={styles.emptyMiniText}>Track expenses{"\n"}to see your chart</Text>
              </View>
            )}
          </View>

          {/* Health Score */}
          <View style={[styles.card, { alignItems: "center", justifyContent: "center" }]}>
            <HealthRing score={healthScore} />
          </View>
        </View>

        {/* Weekly Bar Chart */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Feather name="bar-chart-2" size={16} color={Colors.primary} />
            <Text style={styles.sectionTitle}>This Week</Text>
          </View>
          <WeeklyBar data={weeklyData} />
          <Text style={styles.chartCaption}>
            {weeklyData.filter(d => d.amount > 0).length === 0
              ? "Start adding transactions to see your weekly spending pattern"
              : `Total: ${formatCurrency(weeklyData.reduce((s, d) => s + d.amount, 0))}`}
          </Text>
        </View>

        {/* Savings Goals */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Feather name="target" size={16} color={Colors.purple} />
            <Text style={styles.sectionTitle}>Savings Goals</Text>
            <TouchableOpacity onPress={() => router.push("/(tabs)/goals")}>
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          </View>
          {goals.length === 0 ? (
            <TouchableOpacity style={styles.emptyGoalBanner} onPress={() => { tap(); router.push("/(tabs)/goals"); }}>
              <Text style={{ fontSize: 32 }}>🎯</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.emptyGoalTitle}>Let's get your first goal started 💪</Text>
                <Text style={styles.emptyGoalSub}>Save for a trip, emergency fund, new gadget — anything!</Text>
              </View>
              <Feather name="chevron-right" size={18} color={Colors.primary} />
            </TouchableOpacity>
          ) : (
            <View style={{ gap: 10 }}>
              {goals.slice(0, 3).map((goal: any) => {
                const pct = Math.min(1, goal.currentAmount / Math.max(goal.targetAmount, 1));
                const remaining = goal.targetAmount - goal.currentAmount;
                return (
                  <View key={goal.id} style={styles.goalRow}>
                    <Text style={styles.goalEmoji}>{goal.emoji}</Text>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
                        <Text style={styles.goalTitle} numberOfLines={1}>{goal.title}</Text>
                        <Text style={[styles.goalPct, { color: pct >= 1 ? Colors.primary : Colors.textSecondary }]}>
                          {Math.round(pct * 100)}%
                        </Text>
                      </View>
                      <View style={styles.goalBarTrack}>
                        <View style={[styles.goalBarFill, { width: `${pct * 100}%` as any }]} />
                      </View>
                      <Text style={styles.goalSub}>
                        {pct >= 1 ? "🎉 Goal reached!" : `${formatCurrency(remaining)} to go`}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* Recent Transactions */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Feather name="clock" size={16} color={Colors.gold} />
            <Text style={styles.sectionTitle}>Recent</Text>
            <TouchableOpacity onPress={() => router.push("/(tabs)/transactions")}>
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          </View>
          {recentTransactions.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={{ fontSize: 40, textAlign: "center" }}>💸</Text>
              <Text style={styles.emptyTitle}>Every dollar tracked is a dollar in your control</Text>
              <Text style={styles.emptySubtitle}>Add your first expense to start understanding where your money goes.</Text>
              <TouchableOpacity style={styles.emptyBtn} onPress={() => { tap(); router.push("/add-transaction"); }}>
                <Feather name="plus" size={16} color={Colors.background} />
                <Text style={styles.emptyBtnText}>Add First Transaction</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={{ gap: 12 }}>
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
          )}
        </View>
      </ScrollView>
    </>
  );

  return currentSource ? (
    <ImageBackground
      source={currentSource}
      style={styles.container}
      imageStyle={{ opacity: 0.22 }}
    >
      {content}
    </ImageBackground>
  ) : (
    <View style={styles.container}>{content}</View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingBottom: 12 },
  greeting: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary },
  name: { fontFamily: "Inter_700Bold", fontSize: 22, color: Colors.text, marginTop: 2 },
  aiBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: `${Colors.primary}18`, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: `${Colors.primary}30` },
  addBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.primary, alignItems: "center", justifyContent: "center" },
  avatarBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: `${Colors.primary}25`, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: Colors.primary },
  avatarBtnText: { fontFamily: "Inter_700Bold", fontSize: 16, color: Colors.primary },
  cardFilterBanner: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 20, marginBottom: 10, backgroundColor: `${Colors.primary}15`, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: `${Colors.primary}30` },
  cardFilterText: { flex: 1, fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.primary },
  cardFilterClear: { width: 22, height: 22, borderRadius: 11, backgroundColor: `${Colors.primary}25`, alignItems: "center", justifyContent: "center" },
  cardFilterClearText: { fontSize: 12, color: Colors.primary, fontFamily: "Inter_700Bold" },

  balanceCard: { marginHorizontal: 20, backgroundColor: Colors.card, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: Colors.border, marginBottom: 16 },
  balanceLabel: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary, marginBottom: 4 },
  balanceAmount: { fontFamily: "Inter_700Bold", fontSize: 36, color: Colors.text, marginBottom: 16 },
  balanceRow: { flexDirection: "row", alignItems: "center" },
  balanceStat: { flex: 1, alignItems: "center", gap: 3 },
  balanceDivider: { width: 1, height: 32, backgroundColor: Colors.border },
  balanceStatLabel: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.textSecondary },
  balanceStatValue: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.text },
  budgetLabel: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textSecondary },
  budgetPct: { fontFamily: "Inter_700Bold", fontSize: 12 },
  budgetTrack: { height: 6, backgroundColor: Colors.border, borderRadius: 3, overflow: "hidden" },
  budgetFill: { height: 6, borderRadius: 3 },

  quickActions: { flexDirection: "row", paddingHorizontal: 20, gap: 8, marginBottom: 20 },
  quickAction: { flex: 1, alignItems: "center", gap: 6 },
  quickActionIcon: { width: 50, height: 50, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  quickActionLabel: { fontFamily: "Inter_500Medium", fontSize: 10, color: Colors.textSecondary },

  section: { marginHorizontal: 20, backgroundColor: Colors.card, borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: Colors.border },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 },
  sectionTitle: { flex: 1, fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.text },
  seeAll: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.primary },

  rowSection: { flexDirection: "row", marginHorizontal: 20, gap: 12, marginBottom: 16 },
  card: { backgroundColor: Colors.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: Colors.border },
  cardTitle: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.text, marginBottom: 10 },

  insightCard: { flexDirection: "row", gap: 12, backgroundColor: Colors.background, borderRadius: 12, padding: 12, borderLeftWidth: 3 },
  insightEmoji: { fontSize: 22, marginTop: 2 },
  insightTitle: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.text, marginBottom: 3 },
  insightBody: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textSecondary, lineHeight: 18 },
  insightAction: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, marginTop: 6 },
  insightActionText: { fontFamily: "Inter_600SemiBold", fontSize: 12 },

  scoreContainer: { alignItems: "center", gap: 6 },
  scoreRing: { width: 80, height: 80, borderRadius: 40, borderWidth: 4, alignItems: "center", justifyContent: "center", backgroundColor: Colors.background },
  scoreNumber: { fontFamily: "Inter_700Bold", fontSize: 22 },
  scoreLabel: { fontFamily: "Inter_400Regular", fontSize: 9, color: Colors.textSecondary },
  scoreTitle: { fontFamily: "Inter_500Medium", fontSize: 11, color: Colors.textSecondary, textAlign: "center" },
  scoreBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  scoreBadgeText: { fontFamily: "Inter_600SemiBold", fontSize: 11 },

  emptyMini: { alignItems: "center", gap: 6, paddingVertical: 12 },
  emptyMiniText: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.textMuted, textAlign: "center", lineHeight: 16 },

  chartCaption: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.textMuted, textAlign: "center", marginTop: 6 },

  emptyGoalBanner: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: `${Colors.primary}10`, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: `${Colors.primary}25` },
  emptyGoalTitle: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.text, marginBottom: 3 },
  emptyGoalSub: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textSecondary },

  goalRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  goalEmoji: { fontSize: 20 },
  goalTitle: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.text, flex: 1 },
  goalPct: { fontFamily: "Inter_700Bold", fontSize: 12 },
  goalBarTrack: { height: 5, backgroundColor: Colors.border, borderRadius: 3, overflow: "hidden" },
  goalBarFill: { height: 5, backgroundColor: Colors.primary, borderRadius: 3 },
  goalSub: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.textMuted, marginTop: 3 },

  emptyState: { alignItems: "center", gap: 8, paddingVertical: 20, paddingHorizontal: 12 },
  emptyTitle: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.text, textAlign: "center" },
  emptySubtitle: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary, textAlign: "center", lineHeight: 20 },
  emptyBtn: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: Colors.primary, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 14, marginTop: 4 },
  emptyBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.background },

  txnRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  txnIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  txnMerchant: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.text },
  txnCategory: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textSecondary, marginTop: 1 },
  txnAmount: { fontFamily: "Inter_700Bold", fontSize: 14 },

  sectionPad: { paddingHorizontal: 20, marginBottom: 16 },

  personalityCard: { backgroundColor: Colors.card, borderRadius: 18, padding: 16, borderWidth: 1.5 },
  personalityBadge: { width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  personalityLabel: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.textMuted, marginBottom: 2 },
  personalityTitle: { fontFamily: "Inter_700Bold", fontSize: 18 },
  whatIfBtn: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20, borderWidth: 1 },
  whatIfText: { fontFamily: "Inter_600SemiBold", fontSize: 12 },
  personalityDesc: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary, lineHeight: 20, marginBottom: 12 },
  personalityTips: { gap: 7 },
  personalityTip: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  tipDot: { width: 6, height: 6, borderRadius: 3, marginTop: 7, flexShrink: 0 },
  tipText: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary, flex: 1, lineHeight: 20 },

  tipCard: { backgroundColor: `${Colors.gold}12`, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: `${Colors.gold}30`, gap: 10 },
  tipCardLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  tipCardEmoji: { fontSize: 22 },
  tipCardLabel: { fontFamily: "Inter_700Bold", fontSize: 13, color: Colors.gold },
  tipCardDate: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.textMuted },
  tipCardText: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.text, lineHeight: 21 },
});
