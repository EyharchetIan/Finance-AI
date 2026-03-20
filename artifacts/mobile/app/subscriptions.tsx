import React from "react";
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useFinance } from "@/context/FinanceContext";
import Colors from "@/constants/colors";
import { useTabBarHeight } from "@/hooks/use-tab-bar-height";

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
}

export default function SubscriptionsScreen() {
  const insets = useSafeAreaInsets();
  const tabBarHeight = useTabBarHeight();
  const { token } = useAuth();
  const { transactions } = useFinance();

  const { data: subs = [] } = useQuery({
    queryKey: ["subscriptions", token],
    queryFn: () => api.subscriptions.list(token),
  });

  // Detect recurring from transactions
  const recurring = transactions.filter(t => t.isRecurring);
  const detected: any[] = [...subs];
  recurring.forEach((t: any) => {
    if (!detected.find(s => s.merchant === t.merchant)) {
      detected.push({
        id: `txn-${t.id}`,
        merchant: t.merchant,
        amount: t.amount,
        category: t.category,
        billingCycle: "monthly",
        isActive: true,
        source: "detected",
      });
    }
  });

  const monthlyTotal = detected.filter(s => s.isActive).reduce((a, s) => {
    const factor = s.billingCycle === "yearly" ? 1 / 12 : s.billingCycle === "weekly" ? 4.33 : 1;
    return a + s.amount * factor;
  }, 0);

  const yearlyTotal = monthlyTotal * 12;

  return (
    <View style={[styles.container, { backgroundColor: Colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 8) }]}>
        <TouchableOpacity onPress={() => router.back()}>
          <Feather name="arrow-left" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Subscriptions</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* Summary */}
      <View style={styles.summaryCard}>
        <View style={styles.summaryMain}>
          <Text style={styles.summaryLabel}>Monthly Subscriptions</Text>
          <Text style={styles.summaryValue}>{formatCurrency(monthlyTotal)}</Text>
          <Text style={styles.summaryYearly}>{formatCurrency(yearlyTotal)} per year</Text>
        </View>
        <View style={styles.summaryIcon}>
          <Feather name="repeat" size={28} color={Colors.purple} />
        </View>
      </View>

      {detected.length === 0 ? (
        <View style={styles.empty}>
          <Feather name="repeat" size={48} color={Colors.textMuted} />
          <Text style={styles.emptyTitle}>No Subscriptions Found</Text>
          <Text style={styles.emptySubtitle}>Mark transactions as "Recurring" to track subscriptions, or add them manually.</Text>
          <TouchableOpacity style={styles.addBtn} onPress={() => router.push("/add-transaction")}>
            <Text style={styles.addBtnText}>Add Transaction</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={detected}
          keyExtractor={s => s.id?.toString()}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: tabBarHeight + 16 }}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <View style={styles.subCard}>
              <View style={styles.subIcon}>
                <Feather name="repeat" size={18} color={Colors.purple} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.subMerchant}>{item.merchant}</Text>
                <View style={styles.subMeta}>
                  <Text style={styles.subCategory}>{item.category}</Text>
                  {item.source === "detected" && (
                    <View style={styles.detectedBadge}>
                      <Text style={styles.detectedText}>Auto-detected</Text>
                    </View>
                  )}
                </View>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={styles.subAmount}>{formatCurrency(item.amount)}</Text>
                <Text style={styles.subCycle}>/{item.billingCycle?.replace("ly", "") ?? "month"}</Text>
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingBottom: 12 },
  title: { fontFamily: "Inter_700Bold", fontSize: 20, color: Colors.text },
  summaryCard: {
    flexDirection: "row", alignItems: "center", marginHorizontal: 20,
    backgroundColor: `${Colors.purple}20`, borderRadius: 20, padding: 20,
    borderWidth: 1, borderColor: `${Colors.purple}40`, marginBottom: 20,
  },
  summaryMain: { flex: 1 },
  summaryLabel: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary },
  summaryValue: { fontFamily: "Inter_700Bold", fontSize: 34, color: Colors.text, marginTop: 4 },
  summaryYearly: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary, marginTop: 4 },
  summaryIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: `${Colors.purple}22`, alignItems: "center", justifyContent: "center" },
  subCard: {
    flexDirection: "row", alignItems: "center", gap: 12, padding: 14,
    backgroundColor: Colors.card, borderRadius: 14, marginBottom: 10, borderWidth: 1, borderColor: Colors.border,
  },
  subIcon: { width: 44, height: 44, borderRadius: 13, backgroundColor: `${Colors.purple}22`, alignItems: "center", justifyContent: "center" },
  subMerchant: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.text },
  subMeta: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 2 },
  subCategory: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textSecondary },
  detectedBadge: { backgroundColor: `${Colors.gold}22`, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  detectedText: { fontFamily: "Inter_500Medium", fontSize: 10, color: Colors.gold },
  subAmount: { fontFamily: "Inter_700Bold", fontSize: 15, color: Colors.text },
  subCycle: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.textSecondary },
  empty: { alignItems: "center", gap: 12, paddingTop: 60, paddingHorizontal: 40 },
  emptyTitle: { fontFamily: "Inter_700Bold", fontSize: 20, color: Colors.text },
  emptySubtitle: { fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.textSecondary, textAlign: "center", lineHeight: 22 },
  addBtn: { backgroundColor: Colors.primary, borderRadius: 14, paddingHorizontal: 24, paddingVertical: 12, marginTop: 8 },
  addBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.background },
});
