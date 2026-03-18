import React, { useState } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput, ScrollView, Platform
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useFinance } from "@/context/FinanceContext";
import { useAuth } from "@/lib/auth";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import Colors from "@/constants/colors";

const CATEGORIES = ["Food", "Groceries", "Transport", "Gas", "Shopping", "Entertainment", "Subscriptions", "Health", "Education", "Travel", "Bills", "Rent", "Other"];

const CATEGORY_COLORS: Record<string, string> = {
  Food: "#FF6B6B", Groceries: "#4ECDC4", Transport: "#45B7D1", Gas: "#FFA07A",
  Shopping: "#98D8C8", Entertainment: "#DDA0DD", Subscriptions: "#778899",
  Health: "#FF69B4", Education: "#87CEEB", Travel: "#20B2AA",
  Bills: "#F4A460", Rent: "#9370DB", Other: "#708090",
};

const QUICK_MERCHANTS = ["Starbucks", "Amazon", "Netflix", "Uber", "Whole Foods", "Apple", "Spotify", "McDonald's"];

export default function AddTransactionScreen() {
  const insets = useSafeAreaInsets();
  const { addTransaction } = useFinance();
  const { token } = useAuth();
  const [form, setForm] = useState({
    merchant: "",
    amount: "",
    category: "Food",
    type: "expense" as "expense" | "income",
    note: "",
    isRecurring: false,
    isShared: false,
    date: new Date().toISOString().split("T")[0],
  });
  const [saving, setSaving] = useState(false);

  const { data: group } = useQuery({
    queryKey: ["group"],
    queryFn: () => api.groups.mine(token),
    enabled: !!token,
  });

  async function handleSave() {
    if (!form.merchant || !form.amount) return;
    setSaving(true);
    try {
      await addTransaction({
        merchant: form.merchant,
        amount: parseFloat(form.amount),
        category: form.category,
        type: form.type,
        note: form.note || null,
        isRecurring: form.isRecurring,
        isShared: form.isShared && !!group,
        groupId: form.isShared && group ? group.id : null,
        date: new Date(form.date).toISOString(),
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: Colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 8) }]}>
        <TouchableOpacity onPress={() => router.back()}>
          <Feather name="x" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Add Transaction</Text>
        <TouchableOpacity onPress={handleSave} disabled={saving || !form.merchant || !form.amount}>
          <Text style={[styles.saveBtn, (!form.merchant || !form.amount) && styles.saveBtnDisabled]}>Save</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Type Toggle */}
        <View style={styles.typeToggle}>
          <TouchableOpacity
            style={[styles.typeBtn, form.type === "expense" && styles.typeBtnActiveExpense]}
            onPress={() => setForm(f => ({ ...f, type: "expense" }))}
          >
            <Feather name="arrow-down-circle" size={16} color={form.type === "expense" ? Colors.background : Colors.red} />
            <Text style={[styles.typeBtnText, form.type === "expense" && styles.typeBtnTextActive]}>Expense</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.typeBtn, form.type === "income" && styles.typeBtnActiveIncome]}
            onPress={() => setForm(f => ({ ...f, type: "income" }))}
          >
            <Feather name="arrow-up-circle" size={16} color={form.type === "income" ? Colors.background : Colors.primary} />
            <Text style={[styles.typeBtnText, form.type === "income" && styles.typeBtnTextActive]}>Income</Text>
          </TouchableOpacity>
        </View>

        {/* Amount */}
        <View style={styles.amountContainer}>
          <Text style={styles.currency}>$</Text>
          <TextInput
            style={styles.amountInput}
            placeholder="0.00"
            placeholderTextColor={Colors.textMuted}
            keyboardType="decimal-pad"
            value={form.amount}
            onChangeText={v => setForm(f => ({ ...f, amount: v }))}
            autoFocus
          />
        </View>

        {/* Merchant */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Merchant / Description</Text>
          <TextInput
            style={styles.input}
            placeholder="Where did you spend?"
            placeholderTextColor={Colors.textMuted}
            value={form.merchant}
            onChangeText={v => setForm(f => ({ ...f, merchant: v }))}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quickList}>
            {QUICK_MERCHANTS.map(m => (
              <TouchableOpacity key={m} style={styles.quickChip} onPress={() => setForm(f => ({ ...f, merchant: m }))}>
                <Text style={styles.quickChipText}>{m}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Category */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Category</Text>
          <View style={styles.categoryGrid}>
            {CATEGORIES.map(c => (
              <TouchableOpacity
                key={c}
                style={[styles.categoryChip, form.category === c && { backgroundColor: CATEGORY_COLORS[c], borderColor: CATEGORY_COLORS[c] }]}
                onPress={() => { setForm(f => ({ ...f, category: c })); Haptics.selectionAsync(); }}
              >
                <Text style={[styles.categoryChipText, form.category === c && styles.categoryChipTextActive]}>{c}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Date */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Date</Text>
          <TextInput
            style={styles.input}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={Colors.textMuted}
            value={form.date}
            onChangeText={v => setForm(f => ({ ...f, date: v }))}
          />
        </View>

        {/* Note */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Note (optional)</Text>
          <TextInput
            style={[styles.input, styles.noteInput]}
            placeholder="Any additional details..."
            placeholderTextColor={Colors.textMuted}
            value={form.note}
            onChangeText={v => setForm(f => ({ ...f, note: v }))}
            multiline
          />
        </View>

        {/* Recurring */}
        <TouchableOpacity
          style={styles.recurringRow}
          onPress={() => { setForm(f => ({ ...f, isRecurring: !f.isRecurring })); Haptics.selectionAsync(); }}
        >
          <View>
            <Text style={styles.recurringLabel}>Recurring transaction</Text>
            <Text style={styles.recurringSubLabel}>Subscription or regular payment</Text>
          </View>
          <View style={[styles.toggle, form.isRecurring && styles.toggleOn]}>
            <View style={[styles.toggleThumb, form.isRecurring && styles.toggleThumbOn]} />
          </View>
        </TouchableOpacity>

        {group && (
          <TouchableOpacity
            style={[styles.recurringRow, form.isShared && { borderColor: `${Colors.primary}60` }]}
            onPress={() => { setForm(f => ({ ...f, isShared: !f.isShared })); Haptics.selectionAsync(); }}
          >
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Text style={styles.recurringLabel}>Share with group</Text>
                <View style={{ backgroundColor: `${Colors.primary}20`, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>
                  <Text style={{ fontFamily: "Inter_600SemiBold", fontSize: 10, color: Colors.primary }}>{group.name}</Text>
                </View>
              </View>
              <Text style={styles.recurringSubLabel}>Visible to all group members</Text>
            </View>
            <View style={[styles.toggle, form.isShared && styles.toggleOn]}>
              <View style={[styles.toggleThumb, form.isShared && styles.toggleThumbOn]} />
            </View>
          </TouchableOpacity>
        )}

        <TouchableOpacity style={styles.submitBtn} onPress={handleSave} disabled={saving || !form.merchant || !form.amount}>
          <Text style={styles.submitBtnText}>{saving ? "Saving..." : "Add Transaction"}</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingBottom: 16 },
  title: { fontFamily: "Inter_700Bold", fontSize: 18, color: Colors.text },
  saveBtn: { fontFamily: "Inter_600SemiBold", fontSize: 17, color: Colors.primary },
  saveBtnDisabled: { color: Colors.textMuted },
  typeToggle: { flexDirection: "row", marginHorizontal: 20, gap: 10, marginBottom: 20 },
  typeBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    paddingVertical: 12, borderRadius: 14, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.card,
  },
  typeBtnActiveExpense: { backgroundColor: Colors.red, borderColor: Colors.red },
  typeBtnActiveIncome: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  typeBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.textSecondary },
  typeBtnTextActive: { color: Colors.background },
  amountContainer: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginBottom: 24, paddingHorizontal: 20 },
  currency: { fontFamily: "Inter_700Bold", fontSize: 40, color: Colors.textSecondary, marginRight: 4 },
  amountInput: { fontFamily: "Inter_700Bold", fontSize: 52, color: Colors.text, minWidth: 120, textAlign: "center" },
  fieldGroup: { paddingHorizontal: 20, marginBottom: 20 },
  fieldLabel: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.textSecondary, marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.5 },
  input: {
    backgroundColor: Colors.card, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12,
    fontFamily: "Inter_400Regular", fontSize: 16, color: Colors.text, borderWidth: 1, borderColor: Colors.border,
  },
  noteInput: { minHeight: 80, textAlignVertical: "top", paddingTop: 12 },
  quickList: { marginTop: 8 },
  quickChip: { backgroundColor: Colors.card, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, marginRight: 8, borderWidth: 1, borderColor: Colors.border },
  quickChipText: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.textSecondary },
  categoryGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  categoryChip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.border,
  },
  categoryChipText: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.textSecondary },
  categoryChipTextActive: { color: Colors.background },
  recurringRow: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    marginHorizontal: 20, backgroundColor: Colors.card, borderRadius: 14, padding: 16, marginBottom: 20, borderWidth: 1, borderColor: Colors.border,
  },
  recurringLabel: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.text },
  recurringSubLabel: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  toggle: { width: 48, height: 28, borderRadius: 14, backgroundColor: Colors.border, justifyContent: "center", paddingHorizontal: 2 },
  toggleOn: { backgroundColor: Colors.primary },
  toggleThumb: { width: 24, height: 24, borderRadius: 12, backgroundColor: Colors.text, alignSelf: "flex-start" },
  toggleThumbOn: { alignSelf: "flex-end" },
  submitBtn: { marginHorizontal: 20, backgroundColor: Colors.primary, borderRadius: 14, paddingVertical: 16, alignItems: "center" },
  submitBtnText: { fontFamily: "Inter_700Bold", fontSize: 17, color: Colors.background },
});
