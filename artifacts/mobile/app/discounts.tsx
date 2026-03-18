import React, { useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Platform, Linking,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather, Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useFinance } from "@/context/FinanceContext";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import Colors from "@/constants/colors";

const CATEGORY_COLORS: Record<string, string> = {
  cashback: Colors.primary,
  subscription: Colors.purple,
  grocery: "#4ADE80",
  dining: "#FB923C",
  transport: "#60A5FA",
  shopping: "#E879F9",
  utilities: "#FBBF24",
  entertainment: "#A78BFA",
};

interface Discount {
  title: string;
  description: string;
  category: string;
  estimatedSavings: string;
  emoji: string;
  actionText: string;
}

export default function DiscountsScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { transactions, goals } = useFinance();
  const [loading, setLoading] = useState(false);
  const [discounts, setDiscounts] = useState<Discount[]>([]);
  const [location, setLocation] = useState("United States");
  const [fetched, setFetched] = useState(false);

  async function findDiscounts() {
    setLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const expenses = transactions.filter(t => t.type === "expense");
      const monthly = expenses.reduce((a, t) => a + t.amount, 0);
      const cats: Record<string, number> = {};
      expenses.forEach(t => { cats[t.category] = (cats[t.category] || 0) + t.amount; });
      const top = Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([c]) => c);

      const res = await api.ai.findDiscounts({
        location,
        topCategories: top.length > 0 ? top : ["groceries", "food", "entertainment"],
        monthlySpend: Math.round(monthly),
        goals: goals.map((g: any) => g.title).join(", ") || "save money",
      }, token);
      setDiscounts(res.discounts || []);
      setFetched(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      setDiscounts([]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: Colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 10) }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="x" size={22} color={Colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>AI Discount Finder</Text>
          <Text style={styles.headerSub}>Personalized savings for you</Text>
        </View>
        <View style={[styles.aiBadge]}>
          <Ionicons name="sparkles" size={14} color={Colors.background} />
          <Text style={styles.aiBadgeText}>AI</Text>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 30 }]}>
        {/* Intro card */}
        <View style={styles.introCard}>
          <Text style={styles.introEmoji}>🏷️</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.introTitle}>Find your savings</Text>
            <Text style={styles.introSub}>Based on your spending patterns, our AI will suggest cashback, discounts, and deals tailored just for you.</Text>
          </View>
        </View>

        {!fetched && !loading && (
          <TouchableOpacity style={styles.findBtn} onPress={findDiscounts}>
            <Ionicons name="sparkles" size={20} color={Colors.background} />
            <Text style={styles.findBtnText}>Find Discounts & Deals</Text>
          </TouchableOpacity>
        )}

        {loading && (
          <View style={styles.loadingCard}>
            <ActivityIndicator color={Colors.primary} size="large" />
            <Text style={styles.loadingTitle}>Searching for deals…</Text>
            <Text style={styles.loadingSub}>Analyzing your spending to find personalized discounts</Text>
          </View>
        )}

        {fetched && !loading && discounts.length === 0 && (
          <View style={styles.emptyCard}>
            <Text style={{ fontSize: 40 }}>🔍</Text>
            <Text style={styles.emptyText}>No discounts found. Try adding some transactions first.</Text>
          </View>
        )}

        {discounts.map((d, i) => {
          const color = CATEGORY_COLORS[d.category] || Colors.primary;
          return (
            <View key={i} style={[styles.discountCard, { borderLeftColor: color, borderLeftWidth: 3 }]}>
              <View style={styles.discountTop}>
                <Text style={{ fontSize: 30 }}>{d.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.discountTitle}>{d.title}</Text>
                  <View style={[styles.catBadge, { backgroundColor: `${color}22` }]}>
                    <Text style={[styles.catBadgeText, { color }]}>{d.category}</Text>
                  </View>
                </View>
                <View style={[styles.savingsBadge, { backgroundColor: `${Colors.primary}20` }]}>
                  <Text style={styles.savingsText}>{d.estimatedSavings}</Text>
                </View>
              </View>
              <Text style={styles.discountDesc}>{d.description}</Text>
              <TouchableOpacity style={[styles.actionBtn, { borderColor: color }]}>
                <Text style={[styles.actionBtnText, { color }]}>{d.actionText}</Text>
                <Feather name="external-link" size={13} color={color} />
              </TouchableOpacity>
            </View>
          );
        })}

        {fetched && discounts.length > 0 && (
          <TouchableOpacity style={styles.refreshBtn} onPress={findDiscounts}>
            <Feather name="refresh-cw" size={16} color={Colors.primary} />
            <Text style={styles.refreshBtnText}>Find more deals</Text>
          </TouchableOpacity>
        )}

        {/* Savings tip */}
        <View style={styles.tipCard}>
          <Ionicons name="bulb-outline" size={20} color={Colors.gold} />
          <Text style={styles.tipText}>
            Add your location in Settings to get deals specific to your area, like local grocery store offers and regional cashback programs.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingBottom: 16 },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.card, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontFamily: "Inter_700Bold", fontSize: 22, color: Colors.text },
  headerSub: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textSecondary },
  aiBadge: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: Colors.primary, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5 },
  aiBadgeText: { fontFamily: "Inter_700Bold", fontSize: 12, color: Colors.background },

  content: { paddingHorizontal: 20, gap: 16 },

  introCard: { flexDirection: "row", alignItems: "flex-start", gap: 14, backgroundColor: Colors.card, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: Colors.border },
  introEmoji: { fontSize: 36 },
  introTitle: { fontFamily: "Inter_700Bold", fontSize: 16, color: Colors.text, marginBottom: 6 },
  introSub: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary, lineHeight: 18 },

  findBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: Colors.primary, borderRadius: 16, paddingVertical: 17 },
  findBtnText: { fontFamily: "Inter_700Bold", fontSize: 16, color: Colors.background },

  loadingCard: { backgroundColor: Colors.card, borderRadius: 20, padding: 40, alignItems: "center", gap: 14, borderWidth: 1, borderColor: Colors.border },
  loadingTitle: { fontFamily: "Inter_600SemiBold", fontSize: 17, color: Colors.text },
  loadingSub: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary, textAlign: "center" },

  emptyCard: { backgroundColor: Colors.card, borderRadius: 16, padding: 30, alignItems: "center", gap: 12, borderWidth: 1, borderColor: Colors.border },
  emptyText: { fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.textSecondary, textAlign: "center" },

  discountCard: { backgroundColor: Colors.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: Colors.border, gap: 10 },
  discountTop: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  discountTitle: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.text, marginBottom: 6 },
  catBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, alignSelf: "flex-start" },
  catBadgeText: { fontFamily: "Inter_600SemiBold", fontSize: 10, textTransform: "capitalize" },
  savingsBadge: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  savingsText: { fontFamily: "Inter_700Bold", fontSize: 12, color: Colors.primary },
  discountDesc: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary, lineHeight: 18 },
  actionBtn: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, alignSelf: "flex-start" },
  actionBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 13 },

  refreshBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1, borderColor: `${Colors.primary}40`, borderRadius: 14, paddingVertical: 14 },
  refreshBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.primary },

  tipCard: { flexDirection: "row", alignItems: "flex-start", gap: 10, backgroundColor: `${Colors.gold}15`, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: `${Colors.gold}30` },
  tipText: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary, flex: 1, lineHeight: 18 },
});
