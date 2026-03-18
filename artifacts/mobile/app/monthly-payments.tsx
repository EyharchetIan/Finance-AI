import React, { useState, useCallback } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Modal, Alert, ActivityIndicator, Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import Colors from "@/constants/colors";

const CATEGORIES = [
  { key: "groceries", label: "Groceries", emoji: "🛒", color: "#4ADE80" },
  { key: "transport", label: "Transport", emoji: "🚗", color: "#60A5FA" },
  { key: "utilities", label: "Utilities", emoji: "💡", color: "#FBBF24" },
  { key: "health", label: "Health", emoji: "❤️", color: "#F87171" },
  { key: "entertainment", label: "Entertainment", emoji: "🎬", color: "#A78BFA" },
  { key: "food", label: "Dining", emoji: "🍔", color: "#FB923C" },
  { key: "shopping", label: "Shopping", emoji: "🛍️", color: "#E879F9" },
  { key: "insurance", label: "Insurance", emoji: "🛡️", color: "#34D399" },
  { key: "subscriptions", label: "Subscriptions", emoji: "📱", color: "#818CF8" },
  { key: "education", label: "Education", emoji: "📚", color: "#38BDF8" },
  { key: "fitness", label: "Fitness", emoji: "💪", color: "#F472B6" },
  { key: "other", label: "Other", emoji: "💳", color: "#9CA3AF" },
];

const QUICK_PRESETS = [
  { name: "Car Insurance", emoji: "🚗", category: "insurance", color: "#34D399" },
  { name: "Groceries", emoji: "🛒", category: "groceries", color: "#4ADE80" },
  { name: "Netflix", emoji: "🎬", category: "subscriptions", color: "#A78BFA" },
  { name: "Gym", emoji: "💪", category: "fitness", color: "#F472B6" },
  { name: "Rent", emoji: "🏠", category: "utilities", color: "#FBBF24" },
  { name: "Electricity", emoji: "💡", category: "utilities", color: "#FBBF24" },
];

function ProgressBar({ percent, color }: { percent: number; color: string }) {
  const isOver = percent >= 100;
  return (
    <View style={styles.progressTrack}>
      <View style={[
        styles.progressFill,
        {
          width: `${Math.min(percent, 100)}%` as any,
          backgroundColor: isOver ? Colors.red : percent > 80 ? Colors.gold : color,
        },
      ]} />
    </View>
  );
}

function PaymentCard({ item, onEdit, onDelete }: { item: any; onEdit: (i: any) => void; onDelete: (id: number) => void }) {
  const cat = CATEGORIES.find(c => c.key === item.category) || CATEGORIES[CATEGORIES.length - 1];
  const isOver = item.percentUsed >= 100;
  const isWarning = item.percentUsed >= 80 && !isOver;

  return (
    <View style={[styles.card, { borderLeftColor: item.color || cat.color, borderLeftWidth: 3 }]}>
      <View style={styles.cardTop}>
        <View style={styles.cardLeft}>
          <Text style={styles.cardEmoji}>{item.emoji}</Text>
          <View>
            <Text style={styles.cardName}>{item.name}</Text>
            <Text style={styles.cardCat}>{cat.label}</Text>
          </View>
        </View>
        <View style={styles.cardRight}>
          <Text style={[styles.cardAmount, isOver && { color: Colors.red }]}>
            ${item.spentThisMonth.toFixed(0)}
            <Text style={styles.cardLimit}>/{item.budgetLimit.toFixed(0)}</Text>
          </Text>
          <View style={styles.cardActions}>
            <TouchableOpacity onPress={() => onEdit(item)} style={styles.actionBtn}>
              <Feather name="edit-2" size={14} color={Colors.textSecondary} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => onDelete(item.id)} style={styles.actionBtn}>
              <Feather name="trash-2" size={14} color={Colors.red} />
            </TouchableOpacity>
          </View>
        </View>
      </View>
      <ProgressBar percent={item.percentUsed} color={item.color || cat.color} />
      <View style={styles.cardFooter}>
        <Text style={[
          styles.cardStatus,
          isOver ? { color: Colors.red } : isWarning ? { color: Colors.gold } : { color: Colors.textSecondary },
        ]}>
          {isOver
            ? `Over budget by $${(item.spentThisMonth - item.budgetLimit).toFixed(0)}`
            : isWarning
              ? `$${item.remaining.toFixed(0)} left (${100 - item.percentUsed}%)`
              : `$${item.remaining.toFixed(0)} remaining`}
        </Text>
        <Text style={styles.cardPercent}>{item.percentUsed}%</Text>
      </View>
    </View>
  );
}

export default function MonthlyPaymentsScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const qc = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ name: "", emoji: "💳", category: "other", budgetLimit: "", color: Colors.primary });

  const { data: payments = [], isLoading } = useQuery({
    queryKey: ["monthly-payments"],
    queryFn: () => api.monthlyPayments.list(token),
  });

  const createMut = useMutation({
    mutationFn: (data: any) => api.monthlyPayments.create(data, token),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["monthly-payments"] }); closeModal(); },
  });

  const updateMut = useMutation({
    mutationFn: ({ id, data }: any) => api.monthlyPayments.update(id, data, token),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["monthly-payments"] }); closeModal(); },
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => api.monthlyPayments.delete(id, token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["monthly-payments"] }),
  });

  function openAdd(preset?: any) {
    setEditing(null);
    setForm(preset ? { name: preset.name, emoji: preset.emoji, category: preset.category, budgetLimit: "", color: preset.color } : { name: "", emoji: "💳", category: "other", budgetLimit: "", color: Colors.primary });
    setShowModal(true);
  }

  function openEdit(item: any) {
    setEditing(item);
    setForm({ name: item.name, emoji: item.emoji, category: item.category, budgetLimit: item.budgetLimit.toString(), color: item.color || Colors.primary });
    setShowModal(true);
  }

  function closeModal() { setShowModal(false); setEditing(null); }

  function handleDelete(id: number) {
    Alert.alert("Remove Category", "Remove this spending category?", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); deleteMut.mutate(id); } },
    ]);
  }

  async function handleSave() {
    if (!form.name.trim() || !form.budgetLimit) { Alert.alert("Missing info", "Please enter a name and budget limit."); return; }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const data = { name: form.name.trim(), emoji: form.emoji, category: form.category, budgetLimit: parseFloat(form.budgetLimit), color: form.color };
    if (editing) {
      updateMut.mutate({ id: editing.id, data });
    } else {
      createMut.mutate(data);
    }
  }

  const totalBudget = payments.reduce((a: number, p: any) => a + p.budgetLimit, 0);
  const totalSpent = payments.reduce((a: number, p: any) => a + p.spentThisMonth, 0);
  const overCount = payments.filter((p: any) => p.percentUsed >= 100).length;

  const now = new Date();
  const monthName = now.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return (
    <View style={[styles.container, { backgroundColor: Colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 10) }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="x" size={22} color={Colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Monthly Payments</Text>
          <Text style={styles.headerSub}>{monthName}</Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={() => openAdd()}>
          <Feather name="plus" size={20} color={Colors.background} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}>
        {/* Summary card */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryValue}>${totalBudget.toFixed(0)}</Text>
              <Text style={styles.summaryLabel}>Total Budget</Text>
            </View>
            <View style={[styles.summaryDivider]} />
            <View style={styles.summaryItem}>
              <Text style={[styles.summaryValue, totalSpent > totalBudget && { color: Colors.red }]}>${totalSpent.toFixed(0)}</Text>
              <Text style={styles.summaryLabel}>Spent</Text>
            </View>
            <View style={[styles.summaryDivider]} />
            <View style={styles.summaryItem}>
              <Text style={[styles.summaryValue, { color: totalBudget - totalSpent < 0 ? Colors.red : Colors.primary }]}>
                ${Math.abs(totalBudget - totalSpent).toFixed(0)}
              </Text>
              <Text style={styles.summaryLabel}>{totalBudget - totalSpent < 0 ? "Over" : "Left"}</Text>
            </View>
          </View>
          {overCount > 0 && (
            <View style={styles.warningBanner}>
              <Feather name="alert-triangle" size={14} color={Colors.red} />
              <Text style={styles.warningText}>{overCount} categor{overCount > 1 ? "ies are" : "y is"} over budget</Text>
            </View>
          )}
        </View>

        {/* Payment cards */}
        <View style={styles.section}>
          {isLoading ? (
            <ActivityIndicator color={Colors.primary} style={{ marginTop: 40 }} />
          ) : payments.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyEmoji}>💳</Text>
              <Text style={styles.emptyTitle}>No payment categories yet</Text>
              <Text style={styles.emptySub}>Add categories to track your monthly spending limits</Text>
            </View>
          ) : (
            payments.map((p: any) => (
              <PaymentCard key={p.id} item={p} onEdit={openEdit} onDelete={handleDelete} />
            ))
          )}
        </View>

        {/* Quick presets */}
        {payments.length === 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Quick add</Text>
            <View style={styles.presetGrid}>
              {QUICK_PRESETS.map(p => (
                <TouchableOpacity key={p.name} style={styles.presetChip} onPress={() => openAdd(p)}>
                  <Text style={styles.presetEmoji}>{p.emoji}</Text>
                  <Text style={styles.presetLabel}>{p.name}</Text>
                  <Feather name="plus" size={13} color={Colors.primary} />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {payments.length > 0 && (
          <TouchableOpacity style={styles.addMoreBtn} onPress={() => openAdd()}>
            <Feather name="plus-circle" size={18} color={Colors.primary} />
            <Text style={styles.addMoreText}>Add payment category</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Add/Edit modal */}
      <Modal visible={showModal} transparent animationType="slide" onRequestClose={closeModal}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>{editing ? "Edit Category" : "New Payment Category"}</Text>

            {/* Emoji picker */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.emojiRow}>
              {CATEGORIES.map(c => (
                <TouchableOpacity
                  key={c.key}
                  style={[styles.emojiOption, form.category === c.key && { borderColor: Colors.primary, backgroundColor: `${Colors.primary}20` }]}
                  onPress={() => setForm(f => ({ ...f, category: c.key, emoji: c.emoji, color: c.color }))}
                >
                  <Text style={{ fontSize: 22 }}>{c.emoji}</Text>
                  <Text style={[styles.emojiLabel, form.category === c.key && { color: Colors.primary }]}>{c.label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Name</Text>
              <TextInput
                style={styles.formInput}
                placeholder={`e.g. ${CATEGORIES.find(c => c.key === form.category)?.label || "Groceries"}`}
                placeholderTextColor={Colors.textMuted}
                value={form.name}
                onChangeText={v => setForm(f => ({ ...f, name: v }))}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Monthly limit ($)</Text>
              <TextInput
                style={styles.formInput}
                placeholder="e.g. 300"
                placeholderTextColor={Colors.textMuted}
                value={form.budgetLimit}
                onChangeText={v => setForm(f => ({ ...f, budgetLimit: v }))}
                keyboardType="numeric"
              />
            </View>

            <TouchableOpacity
              style={[styles.saveBtn, (createMut.isPending || updateMut.isPending) && { opacity: 0.6 }]}
              onPress={handleSave}
              disabled={createMut.isPending || updateMut.isPending}
            >
              {(createMut.isPending || updateMut.isPending) ? (
                <ActivityIndicator color={Colors.background} />
              ) : (
                <Text style={styles.saveBtnText}>{editing ? "Save Changes" : "Add Category"}</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity onPress={closeModal} style={styles.cancelBtn}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingBottom: 16 },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.card, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontFamily: "Inter_700Bold", fontSize: 22, color: Colors.text },
  headerSub: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  addBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: Colors.primary, alignItems: "center", justifyContent: "center" },

  summaryCard: { marginHorizontal: 20, backgroundColor: Colors.card, borderRadius: 18, padding: 20, borderWidth: 1, borderColor: Colors.border, marginBottom: 20 },
  summaryRow: { flexDirection: "row", alignItems: "center" },
  summaryItem: { flex: 1, alignItems: "center" },
  summaryValue: { fontFamily: "Inter_700Bold", fontSize: 22, color: Colors.text, marginBottom: 4 },
  summaryLabel: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textSecondary },
  summaryDivider: { width: 1, height: 36, backgroundColor: Colors.border },
  warningBanner: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 14, backgroundColor: `${Colors.red}15`, borderRadius: 10, padding: 10 },
  warningText: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.red },

  section: { paddingHorizontal: 20, gap: 12, marginBottom: 20 },
  sectionTitle: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.textSecondary, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 4 },

  card: { backgroundColor: Colors.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: Colors.border, gap: 10 },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  cardEmoji: { fontSize: 28 },
  cardName: { fontFamily: "Inter_600SemiBold", fontSize: 16, color: Colors.text },
  cardCat: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  cardRight: { alignItems: "flex-end", gap: 4 },
  cardAmount: { fontFamily: "Inter_700Bold", fontSize: 18, color: Colors.text },
  cardLimit: { fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.textSecondary },
  cardActions: { flexDirection: "row", gap: 6 },
  actionBtn: { width: 28, height: 28, borderRadius: 8, backgroundColor: Colors.cardDarker, alignItems: "center", justifyContent: "center" },
  progressTrack: { height: 6, backgroundColor: Colors.cardDarker, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 3 },
  cardFooter: { flexDirection: "row", justifyContent: "space-between" },
  cardStatus: { fontFamily: "Inter_400Regular", fontSize: 12 },
  cardPercent: { fontFamily: "Inter_600SemiBold", fontSize: 12, color: Colors.textSecondary },

  empty: { alignItems: "center", paddingVertical: 40, gap: 10 },
  emptyEmoji: { fontSize: 48 },
  emptyTitle: { fontFamily: "Inter_600SemiBold", fontSize: 18, color: Colors.text },
  emptySub: { fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.textSecondary, textAlign: "center" },

  presetGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  presetChip: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: Colors.card, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: Colors.border },
  presetEmoji: { fontSize: 16 },
  presetLabel: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.text },

  addMoreBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginHorizontal: 20, padding: 16, borderRadius: 14, borderWidth: 1, borderColor: `${Colors.primary}40`, borderStyle: "dashed" },
  addMoreText: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.primary },

  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "flex-end" },
  modalSheet: { backgroundColor: Colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, gap: 16 },
  modalHandle: { width: 36, height: 4, borderRadius: 2, backgroundColor: Colors.border, alignSelf: "center", marginBottom: 4 },
  modalTitle: { fontFamily: "Inter_700Bold", fontSize: 20, color: Colors.text },
  emojiRow: { flexGrow: 0, marginBottom: 4 },
  emojiOption: { alignItems: "center", marginRight: 10, padding: 10, borderRadius: 12, borderWidth: 2, borderColor: "transparent", width: 72 },
  emojiLabel: { fontFamily: "Inter_400Regular", fontSize: 10, color: Colors.textSecondary, marginTop: 4, textAlign: "center" },
  formGroup: { gap: 6 },
  formLabel: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.textSecondary },
  formInput: { backgroundColor: Colors.cardDarker, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 13, fontFamily: "Inter_400Regular", fontSize: 16, color: Colors.text, borderWidth: 1, borderColor: Colors.border },
  saveBtn: { backgroundColor: Colors.primary, borderRadius: 14, paddingVertical: 15, alignItems: "center" },
  saveBtnText: { fontFamily: "Inter_700Bold", fontSize: 16, color: Colors.background },
  cancelBtn: { alignItems: "center", paddingVertical: 8 },
  cancelBtnText: { fontFamily: "Inter_500Medium", fontSize: 15, color: Colors.textSecondary },
});
