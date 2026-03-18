import React, { useState } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  Alert, Platform, Modal, TextInput, ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useFinance } from "@/context/FinanceContext";
import Colors from "@/constants/colors";

const GOAL_EMOJIS = ["🎯", "✈️", "🏠", "🚗", "📱", "💍", "🎓", "🏥", "🐾", "🎄", "💰", "🏖️", "💪", "🎮", "📚"];

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

function GoalCard({ goal, onAddFunds, onDelete }: { goal: any; onAddFunds: () => void; onDelete: () => void }) {
  const progress = Math.min(1, goal.currentAmount / Math.max(goal.targetAmount, 1));
  const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
  const daysLeft = Math.max(0, Math.ceil((new Date(goal.targetDate).getTime() - Date.now()) / 86400000));
  const priorityColor = { high: Colors.red, medium: Colors.gold, low: Colors.primary }[goal.priority as string] || Colors.primary;

  return (
    <TouchableOpacity style={styles.goalCard} onLongPress={onDelete} activeOpacity={0.85}>
      <View style={styles.goalHeader}>
        <Text style={styles.goalEmoji}>{goal.emoji}</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.goalTitle}>{goal.title}</Text>
          <View style={[styles.priorityBadge, { backgroundColor: `${priorityColor}22` }]}>
            <Text style={[styles.priorityText, { color: priorityColor }]}>{goal.priority}</Text>
          </View>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={styles.goalPct}>{Math.round(progress * 100)}%</Text>
          <Text style={styles.goalDays}>{daysLeft}d left</Text>
        </View>
      </View>

      <View style={styles.goalBarTrack}>
        <View style={[styles.goalBarFill, { width: `${progress * 100}%` as any }]} />
      </View>

      <View style={styles.goalAmounts}>
        <Text style={styles.goalCurrent}>{formatCurrency(goal.currentAmount)}</Text>
        <Text style={styles.goalTarget}>of {formatCurrency(goal.targetAmount)}</Text>
      </View>

      <View style={styles.goalStats}>
        <View style={styles.goalStat}>
          <Text style={styles.goalStatLabel}>Weekly need</Text>
          <Text style={styles.goalStatValue}>{formatCurrency(goal.weeklyTarget)}</Text>
        </View>
        <View style={styles.goalStat}>
          <Text style={styles.goalStatLabel}>Monthly need</Text>
          <Text style={styles.goalStatValue}>{formatCurrency(goal.monthlyTarget)}</Text>
        </View>
        <View style={styles.goalStat}>
          <Text style={styles.goalStatLabel}>Remaining</Text>
          <Text style={styles.goalStatValue}>{formatCurrency(remaining)}</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.addFundsBtn} onPress={onAddFunds}>
        <Feather name="plus" size={14} color={Colors.background} />
        <Text style={styles.addFundsText}>Add Funds</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

export default function GoalsScreen() {
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const { goals, addGoal, updateGoal, deleteGoal } = useFinance();
  const [showAddModal, setShowAddModal] = useState(false);
  const [showFundsModal, setShowFundsModal] = useState<{ goal: any } | null>(null);
  const [fundsAmount, setFundsAmount] = useState("");

  const [form, setForm] = useState({
    title: "", targetAmount: "", currentAmount: "0",
    targetDate: new Date(Date.now() + 180 * 86400000).toISOString().split("T")[0],
    priority: "medium", emoji: "🎯",
  });

  async function handleCreate() {
    if (!form.title || !form.targetAmount) return;
    await addGoal({
      title: form.title,
      targetAmount: parseFloat(form.targetAmount),
      currentAmount: parseFloat(form.currentAmount || "0"),
      targetDate: new Date(form.targetDate).toISOString(),
      priority: form.priority,
      emoji: form.emoji,
    });
    setShowAddModal(false);
    setForm({ title: "", targetAmount: "", currentAmount: "0", targetDate: new Date(Date.now() + 180 * 86400000).toISOString().split("T")[0], priority: "medium", emoji: "🎯" });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }

  async function handleAddFunds(goal: any) {
    const amount = parseFloat(fundsAmount);
    if (!amount) return;
    await updateGoal(goal.id, { currentAmount: goal.currentAmount + amount });
    setShowFundsModal(null);
    setFundsAmount("");
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }

  const totalSaved = goals.reduce((a: number, g: any) => a + g.currentAmount, 0);
  const totalTarget = goals.reduce((a: number, g: any) => a + g.targetAmount, 0);

  return (
    <View style={[styles.container, { backgroundColor: Colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 8) }]}>
        <Text style={styles.title}>Savings Goals</Text>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); setShowAddModal(true); }}
        >
          <Feather name="plus" size={20} color={Colors.background} />
        </TouchableOpacity>
      </View>

      {goals.length > 0 && (
        <View style={styles.totalCard}>
          <Text style={styles.totalLabel}>Total Saved</Text>
          <Text style={styles.totalValue}>{formatCurrency(totalSaved)}</Text>
          <Text style={styles.totalTarget}>out of {formatCurrency(totalTarget)} across {goals.length} goals</Text>
          <View style={styles.totalBarTrack}>
            <View style={[styles.totalBarFill, { width: `${Math.min(100, totalTarget > 0 ? (totalSaved / totalTarget) * 100 : 0)}%` as any }]} />
          </View>
        </View>
      )}

      <FlatList
        data={goals}
        keyExtractor={(g: any) => g.id.toString()}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: tabBarHeight + 20 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <View style={styles.emptyIllustration}>
              <Text style={{ fontSize: 64 }}>🎯</Text>
              <View style={styles.emptyBadge}>
                <Text style={{ fontSize: 20 }}>✨</Text>
              </View>
            </View>
            <Text style={styles.emptyTitle}>Let's get your first goal started 💪</Text>
            <Text style={styles.emptySubtitle}>Dream big — save for a trip, emergency fund, new gadget, or anything that matters to you.</Text>
            <View style={styles.emptyIdeas}>
              {["🏖️ Dream vacation", "🚗 New car", "🏠 Home deposit", "💊 Emergency fund"].map(idea => (
                <TouchableOpacity key={idea} style={styles.ideaChip} onPress={() => {
                  const title = idea.split(" ").slice(1).join(" ");
                  setForm(f => ({ ...f, title, emoji: idea[0] }));
                  setShowAddModal(true);
                }}>
                  <Text style={styles.ideaText}>{idea}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={styles.createBtn} onPress={() => setShowAddModal(true)}>
              <Feather name="plus" size={16} color={Colors.background} />
              <Text style={styles.createBtnText}>Create My First Goal</Text>
            </TouchableOpacity>
          </View>
        }
        renderItem={({ item }) => (
          <GoalCard
            goal={item}
            onAddFunds={() => { setShowFundsModal({ goal: item }); setFundsAmount(""); }}
            onDelete={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
              Alert.alert("Delete Goal", "Remove this goal?", [
                { text: "Cancel", style: "cancel" },
                { text: "Delete", style: "destructive", onPress: () => deleteGoal(item.id) },
              ]);
            }}
          />
        )}
      />

      {/* Add Goal Modal */}
      <Modal visible={showAddModal} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>New Goal</Text>
            <TouchableOpacity onPress={() => setShowAddModal(false)}>
              <Feather name="x" size={24} color={Colors.text} />
            </TouchableOpacity>
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.emojiPickerLabel}>Choose Emoji</Text>
            <View style={styles.emojiGrid}>
              {GOAL_EMOJIS.map(e => (
                <TouchableOpacity key={e} style={[styles.emojiBtn, form.emoji === e && styles.emojiBtnActive]} onPress={() => setForm(f => ({ ...f, emoji: e }))}>
                  <Text style={styles.emojiText}>{e}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.fieldLabel}>Goal Name</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Emergency Fund"
              placeholderTextColor={Colors.textMuted}
              value={form.title}
              onChangeText={v => setForm(f => ({ ...f, title: v }))}
            />

            <Text style={styles.fieldLabel}>Target Amount ($)</Text>
            <TextInput
              style={styles.input}
              placeholder="0.00"
              placeholderTextColor={Colors.textMuted}
              keyboardType="decimal-pad"
              value={form.targetAmount}
              onChangeText={v => setForm(f => ({ ...f, targetAmount: v }))}
            />

            <Text style={styles.fieldLabel}>Already Saved ($)</Text>
            <TextInput
              style={styles.input}
              placeholder="0.00"
              placeholderTextColor={Colors.textMuted}
              keyboardType="decimal-pad"
              value={form.currentAmount}
              onChangeText={v => setForm(f => ({ ...f, currentAmount: v }))}
            />

            <Text style={styles.fieldLabel}>Target Date</Text>
            <TextInput
              style={styles.input}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={Colors.textMuted}
              value={form.targetDate}
              onChangeText={v => setForm(f => ({ ...f, targetDate: v }))}
            />

            <Text style={styles.fieldLabel}>Priority</Text>
            <View style={styles.priorityRow}>
              {["low", "medium", "high"].map(p => (
                <TouchableOpacity
                  key={p}
                  style={[styles.priorityBtn, form.priority === p && styles.priorityBtnActive]}
                  onPress={() => setForm(f => ({ ...f, priority: p }))}
                >
                  <Text style={[styles.priorityBtnText, form.priority === p && styles.priorityBtnTextActive]}>{p}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity style={styles.saveBtn} onPress={handleCreate}>
              <Text style={styles.saveBtnText}>Create Goal</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>

      {/* Add Funds Modal */}
      {showFundsModal && (
        <Modal visible={true} animationType="slide" presentationStyle="formSheet">
          <View style={[styles.modal, { paddingTop: 40 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Funds to {showFundsModal.goal.emoji} {showFundsModal.goal.title}</Text>
              <TouchableOpacity onPress={() => setShowFundsModal(null)}>
                <Feather name="x" size={24} color={Colors.text} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.input}
              placeholder="Amount ($)"
              placeholderTextColor={Colors.textMuted}
              keyboardType="decimal-pad"
              value={fundsAmount}
              onChangeText={setFundsAmount}
              autoFocus
            />
            <TouchableOpacity style={styles.saveBtn} onPress={() => handleAddFunds(showFundsModal.goal)}>
              <Text style={styles.saveBtnText}>Add Funds</Text>
            </TouchableOpacity>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingBottom: 12 },
  title: { fontFamily: "Inter_700Bold", fontSize: 28, color: Colors.text },
  addBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.primary, alignItems: "center", justifyContent: "center" },
  totalCard: { marginHorizontal: 20, backgroundColor: Colors.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: Colors.border, marginBottom: 16 },
  totalLabel: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary },
  totalValue: { fontFamily: "Inter_700Bold", fontSize: 30, color: Colors.primary, marginTop: 4 },
  totalTarget: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textSecondary, marginTop: 2, marginBottom: 10 },
  totalBarTrack: { height: 6, backgroundColor: Colors.border, borderRadius: 3, overflow: "hidden" },
  totalBarFill: { height: 6, backgroundColor: Colors.primary, borderRadius: 3 },
  goalCard: { backgroundColor: Colors.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: Colors.border, marginBottom: 14 },
  goalHeader: { flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 14 },
  goalEmoji: { fontSize: 32 },
  goalTitle: { fontFamily: "Inter_700Bold", fontSize: 17, color: Colors.text, marginBottom: 4 },
  priorityBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, alignSelf: "flex-start" },
  priorityText: { fontFamily: "Inter_600SemiBold", fontSize: 11, textTransform: "uppercase" },
  goalPct: { fontFamily: "Inter_700Bold", fontSize: 20, color: Colors.primary },
  goalDays: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.textSecondary },
  goalBarTrack: { height: 8, backgroundColor: Colors.border, borderRadius: 4, overflow: "hidden", marginBottom: 8 },
  goalBarFill: { height: 8, backgroundColor: Colors.primary, borderRadius: 4 },
  goalAmounts: { flexDirection: "row", gap: 6, marginBottom: 12 },
  goalCurrent: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.text },
  goalTarget: { fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.textSecondary },
  goalStats: { flexDirection: "row", marginBottom: 14 },
  goalStat: { flex: 1, alignItems: "center" },
  goalStatLabel: { fontFamily: "Inter_400Regular", fontSize: 10, color: Colors.textSecondary, marginBottom: 2 },
  goalStatValue: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.text },
  addFundsBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: Colors.primary, borderRadius: 12, paddingVertical: 10 },
  addFundsText: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.background },
  empty: { alignItems: "center", gap: 12, paddingTop: 60, paddingHorizontal: 24 },
  emptyIllustration: { position: "relative", marginBottom: 4 },
  emptyBadge: { position: "absolute", bottom: -4, right: -8, width: 34, height: 34, borderRadius: 17, backgroundColor: Colors.card, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: Colors.background },
  emptyTitle: { fontFamily: "Inter_700Bold", fontSize: 22, color: Colors.text, textAlign: "center" },
  emptySubtitle: { fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.textSecondary, textAlign: "center", lineHeight: 22 },
  emptyIdeas: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center", marginTop: 4 },
  ideaChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.border },
  ideaText: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.textSecondary },
  createBtn: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: Colors.primary, borderRadius: 14, paddingHorizontal: 24, paddingVertical: 14, marginTop: 8 },
  createBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 16, color: Colors.background },
  modal: { flex: 1, backgroundColor: Colors.background, padding: 20 },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 24 },
  modalTitle: { fontFamily: "Inter_700Bold", fontSize: 20, color: Colors.text, flex: 1 },
  emojiPickerLabel: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.textSecondary, marginBottom: 10 },
  emojiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 20 },
  emojiBtn: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: Colors.card },
  emojiBtnActive: { backgroundColor: Colors.primary },
  emojiText: { fontSize: 22 },
  fieldLabel: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.textSecondary, marginBottom: 6, marginTop: 12 },
  input: {
    backgroundColor: Colors.card, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: Colors.border,
    fontFamily: "Inter_400Regular", fontSize: 15, color: Colors.text,
  },
  priorityRow: { flexDirection: "row", gap: 10 },
  priorityBtn: { flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: "center", backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.border },
  priorityBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  priorityBtnText: { fontFamily: "Inter_500Medium", fontSize: 14, color: Colors.textSecondary, textTransform: "capitalize" },
  priorityBtnTextActive: { color: Colors.background },
  saveBtn: { backgroundColor: Colors.primary, borderRadius: 14, paddingVertical: 14, alignItems: "center", marginTop: 24, marginBottom: 40 },
  saveBtnText: { fontFamily: "Inter_700Bold", fontSize: 16, color: Colors.background },
});
