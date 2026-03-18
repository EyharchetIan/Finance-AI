import React, { useState } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  Alert, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useFinance } from "@/context/FinanceContext";
import Colors from "@/constants/colors";

const CATEGORIES = ["All", "Food", "Groceries", "Transport", "Shopping", "Entertainment", "Subscriptions", "Health", "Education", "Travel", "Bills", "Rent", "Other"];

const CATEGORY_COLORS: Record<string, string> = {
  Food: "#FF6B6B", Groceries: "#4ECDC4", Transport: "#45B7D1", Gas: "#FFA07A",
  Shopping: "#98D8C8", Entertainment: "#DDA0DD", Subscriptions: "#778899",
  Health: "#FF69B4", Education: "#87CEEB", Travel: "#20B2AA",
  Bills: "#F4A460", Rent: "#9370DB", Other: "#708090",
};

const CATEGORY_ICONS: Record<string, string> = {
  Food: "coffee", Groceries: "shopping-cart", Transport: "navigation",
  Gas: "droplet", Shopping: "shopping-bag", Entertainment: "play",
  Subscriptions: "repeat", Health: "heart", Education: "book",
  Travel: "map", Bills: "file-text", Rent: "home", Other: "more-horizontal",
};

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function TransactionsScreen() {
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const { transactions, deleteTransaction } = useFinance();
  const [filter, setFilter] = useState("All");

  const filtered = filter === "All" ? transactions : transactions.filter(t => t.category === filter);

  function handleDelete(id: number) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert("Delete Transaction", "Remove this transaction?", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteTransaction(id) },
    ]);
  }

  const totalExpense = filtered.filter(t => t.type === "expense").reduce((a, t) => a + t.amount, 0);
  const totalIncome = filtered.filter(t => t.type === "income").reduce((a, t) => a + t.amount, 0);

  return (
    <View style={[styles.container, { backgroundColor: Colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 8) }]}>
        <Text style={styles.title}>Transactions</Text>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); router.push("/add-transaction"); }}
        >
          <Feather name="plus" size={20} color={Colors.background} />
        </TouchableOpacity>
      </View>

      {/* Summary */}
      <View style={styles.summary}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Income</Text>
          <Text style={[styles.summaryValue, { color: Colors.primary }]}>{formatCurrency(totalIncome)}</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Expenses</Text>
          <Text style={[styles.summaryValue, { color: Colors.red }]}>{formatCurrency(totalExpense)}</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Net</Text>
          <Text style={[styles.summaryValue, { color: totalIncome - totalExpense >= 0 ? Colors.primary : Colors.red }]}>
            {formatCurrency(totalIncome - totalExpense)}
          </Text>
        </View>
      </View>

      {/* Filter Chips */}
      <FlatList
        data={CATEGORIES}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterList}
        keyExtractor={item => item}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.filterChip, filter === item && styles.filterChipActive]}
            onPress={() => { setFilter(item); Haptics.selectionAsync(); }}
          >
            <Text style={[styles.filterText, filter === item && styles.filterTextActive]}>{item}</Text>
          </TouchableOpacity>
        )}
      />

      {/* Transactions */}
      <FlatList
        data={filtered}
        keyExtractor={item => item.id.toString()}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: tabBarHeight + 20 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Feather name="credit-card" size={40} color={Colors.textMuted} />
            <Text style={styles.emptyText}>No transactions</Text>
            <TouchableOpacity onPress={() => router.push("/add-transaction")}>
              <Text style={styles.emptyAction}>Add transaction</Text>
            </TouchableOpacity>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.txnCard}
            onLongPress={() => handleDelete(item.id)}
            activeOpacity={0.8}
          >
            <View style={[styles.txnIcon, { backgroundColor: `${CATEGORY_COLORS[item.category] || Colors.textMuted}22` }]}>
              <Feather name={(CATEGORY_ICONS[item.category] || "circle") as any} size={18} color={CATEGORY_COLORS[item.category] || Colors.textMuted} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.txnMerchant} numberOfLines={1}>{item.merchant}</Text>
              <Text style={styles.txnMeta}>{item.category} · {formatDate(item.date)}</Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={[styles.txnAmount, { color: item.type === "income" ? Colors.primary : Colors.text }]}>
                {item.type === "income" ? "+" : "-"}{formatCurrency(item.amount)}
              </Text>
              {item.isRecurring && (
                <View style={styles.recurringBadge}>
                  <Feather name="repeat" size={9} color={Colors.textSecondary} />
                  <Text style={styles.recurringText}>Recurring</Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingHorizontal: 20, paddingBottom: 12,
  },
  title: { fontFamily: "Inter_700Bold", fontSize: 28, color: Colors.text },
  addBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.primary, alignItems: "center", justifyContent: "center" },
  summary: {
    flexDirection: "row", marginHorizontal: 20, backgroundColor: Colors.card,
    borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: Colors.border,
  },
  summaryItem: { flex: 1, alignItems: "center" },
  summaryLabel: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.textSecondary, marginBottom: 4 },
  summaryValue: { fontFamily: "Inter_700Bold", fontSize: 15 },
  summaryDivider: { width: 1, backgroundColor: Colors.border },
  filterList: { paddingHorizontal: 20, gap: 8, paddingBottom: 12 },
  filterChip: {
    paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.border,
  },
  filterChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  filterText: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.textSecondary },
  filterTextActive: { color: Colors.background },
  txnCard: {
    flexDirection: "row", alignItems: "center", gap: 12, padding: 14,
    backgroundColor: Colors.card, borderRadius: 14, marginBottom: 10, borderWidth: 1, borderColor: Colors.border,
  },
  txnIcon: { width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  txnMerchant: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.text },
  txnMeta: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  txnAmount: { fontFamily: "Inter_700Bold", fontSize: 15 },
  recurringBadge: { flexDirection: "row", alignItems: "center", gap: 3, marginTop: 3 },
  recurringText: { fontFamily: "Inter_400Regular", fontSize: 10, color: Colors.textSecondary },
  empty: { alignItems: "center", gap: 10, paddingTop: 60 },
  emptyText: { fontFamily: "Inter_400Regular", fontSize: 16, color: Colors.textSecondary },
  emptyAction: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.primary },
});
