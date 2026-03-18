import React, { useState, useEffect } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  ScrollView, Platform, Alert, Switch,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import Colors from "@/constants/colors";

const CARD_COLORS = [
  "#00D4A0", "#6366F1", "#F59E0B", "#EF4444", "#EC4899",
  "#8B5CF6", "#14B8A6", "#F97316", "#3B82F6", "#10B981",
];

const CARD_EMOJIS = ["💳", "🏦", "💰", "🪙", "💵", "🏧", "🌟", "⚡", "🎯", "🔥"];

const BANKS = [
  "Chase", "Bank of America", "Wells Fargo", "Citibank", "Capital One",
  "US Bank", "TD Bank", "PNC Bank", "Ally Bank", "American Express",
  "Discover", "Barclays", "Other",
];

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

function ordinal(n: number) {
  const s = ["th","st","nd","rd"];
  const v = n % 100;
  return n + (s[(v-20)%10] || s[v] || s[0]);
}

export default function AddCardScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const qc = useQueryClient();
  const params = useLocalSearchParams<{ id?: string }>();
  const isEditing = !!params.id;

  const [type, setType] = useState<"credit" | "debit">("debit");
  const [nickname, setNickname] = useState("");
  const [bank, setBank] = useState("");
  const [customBank, setCustomBank] = useState("");
  const [last4, setLast4] = useState("");
  const [selectedColor, setSelectedColor] = useState(CARD_COLORS[0]);
  const [selectedEmoji, setSelectedEmoji] = useState("💳");
  const [creditLimit, setCreditLimit] = useState("");
  const [dueDate, setDueDate] = useState(15);
  const [dueDateNotification, setDueDateNotification] = useState(true);
  const [income, setIncome] = useState("");
  const [resetDay, setResetDay] = useState(1);
  const [showBankPicker, setShowBankPicker] = useState(false);
  const [showDuePicker, setShowDuePicker] = useState(false);
  const [showResetPicker, setShowResetPicker] = useState(false);

  const { data: cards = [] } = useQuery({
    queryKey: ["cards"],
    queryFn: () => api.cards.list(token),
    enabled: !!token && isEditing,
  });

  useEffect(() => {
    if (isEditing && cards.length > 0) {
      const card = cards.find((c: any) => c.id === parseInt(params.id!));
      if (card) {
        setType(card.type);
        setNickname(card.nickname);
        setBank(card.bank);
        setLast4(card.last4 || "");
        setSelectedColor(card.color);
        setSelectedEmoji(card.emoji);
        setCreditLimit(card.creditLimit ? card.creditLimit.toString() : "");
        setDueDate(card.dueDate || 15);
        setDueDateNotification(card.dueDateNotification);
        setIncome(card.income ? card.income.toString() : "");
        setResetDay(card.resetDay || 1);
      }
    }
  }, [cards, params.id]);

  const createMut = useMutation({
    mutationFn: (data: any) => api.cards.create(data, token),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["cards"] }); router.back(); },
    onError: () => Alert.alert("Error", "Failed to save card"),
  });

  const updateMut = useMutation({
    mutationFn: (data: any) => api.cards.update(parseInt(params.id!), data, token),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["cards"] }); router.back(); },
    onError: () => Alert.alert("Error", "Failed to update card"),
  });

  function save() {
    const finalBank = bank === "Other" ? customBank : bank;
    if (!nickname.trim()) { Alert.alert("Required", "Please enter a card name"); return; }
    if (!finalBank.trim()) { Alert.alert("Required", "Please select a bank"); return; }

    const data = {
      type, nickname: nickname.trim(),
      bank: finalBank.trim(),
      last4: last4.replace(/\D/g, "").slice(-4) || null,
      color: selectedColor,
      emoji: selectedEmoji,
      creditLimit: type === "credit" && creditLimit ? parseFloat(creditLimit) : null,
      dueDate: type === "credit" ? dueDate : null,
      dueDateNotification: type === "credit" ? dueDateNotification : false,
      income: type === "debit" && income ? parseFloat(income) : null,
      resetDay,
    };

    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (isEditing) updateMut.mutate(data);
    else createMut.mutate(data);
  }

  const isBusy = createMut.isPending || updateMut.isPending;
  const finalBank = bank === "Other" ? customBank : bank;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn}>
          <Feather name="x" size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{isEditing ? "Edit Card" : "Add Card"}</Text>
        <TouchableOpacity onPress={save} disabled={isBusy} style={[styles.saveBtn, isBusy && { opacity: 0.5 }]}>
          <Text style={styles.saveBtnText}>{isBusy ? "Saving..." : "Save"}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

        {/* Preview Card */}
        <View style={[styles.previewCard, { backgroundColor: selectedColor }]}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
            <View>
              <Text style={styles.previewBank}>{finalBank || "Bank Name"}</Text>
              <Text style={styles.previewNickname}>{nickname || "Card Name"}</Text>
            </View>
            <View style={styles.previewTypeBadge}>
              <Text style={styles.previewTypeText}>{type === "credit" ? "CREDIT" : "DEBIT"}</Text>
            </View>
          </View>
          <Text style={{ fontSize: 36, textAlign: "center" }}>{selectedEmoji}</Text>
          <Text style={styles.previewLast4}>•••• {last4 || "0000"}</Text>
        </View>

        {/* Type Toggle */}
        <Text style={styles.sectionLabel}>Card Type</Text>
        <View style={styles.typeToggle}>
          {(["debit", "credit"] as const).map((t) => (
            <TouchableOpacity
              key={t}
              style={[styles.typeBtn, type === t && { backgroundColor: Colors.primary }]}
              onPress={() => { setType(t); if (Platform.OS !== "web") Haptics.selectionAsync(); }}
            >
              <Feather name={t === "credit" ? "credit-card" : "dollar-sign"} size={16} color={type === t ? Colors.background : Colors.textMuted} />
              <Text style={[styles.typeBtnText, type === t && { color: Colors.background }]}>
                {t === "credit" ? "Credit" : "Debit"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Color */}
        <Text style={styles.sectionLabel}>Card Color</Text>
        <View style={styles.colorRow}>
          {CARD_COLORS.map(c => (
            <TouchableOpacity key={c} style={[styles.colorDot, { backgroundColor: c }, selectedColor === c && styles.colorDotSelected]}
              onPress={() => setSelectedColor(c)} />
          ))}
        </View>

        {/* Emoji */}
        <Text style={styles.sectionLabel}>Card Icon</Text>
        <View style={styles.emojiRow}>
          {CARD_EMOJIS.map(e => (
            <TouchableOpacity key={e} style={[styles.emojiBtn, selectedEmoji === e && { backgroundColor: `${Colors.primary}30`, borderColor: Colors.primary }]}
              onPress={() => setSelectedEmoji(e)}>
              <Text style={{ fontSize: 22 }}>{e}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Card Name */}
        <Text style={styles.sectionLabel}>Card Name</Text>
        <TextInput style={styles.input} value={nickname} onChangeText={setNickname} placeholder="e.g. Chase Sapphire, My Visa" placeholderTextColor={Colors.textMuted} />

        {/* Bank */}
        <Text style={styles.sectionLabel}>Bank</Text>
        <TouchableOpacity style={styles.picker} onPress={() => setShowBankPicker(!showBankPicker)}>
          <Text style={[styles.pickerText, !bank && { color: Colors.textMuted }]}>{bank || "Select bank..."}</Text>
          <Feather name={showBankPicker ? "chevron-up" : "chevron-down"} size={18} color={Colors.textMuted} />
        </TouchableOpacity>
        {showBankPicker && (
          <View style={styles.dropdown}>
            {BANKS.map(b => (
              <TouchableOpacity key={b} style={[styles.dropdownItem, bank === b && { backgroundColor: `${Colors.primary}20` }]}
                onPress={() => { setBank(b); setShowBankPicker(false); }}>
                <Text style={[styles.dropdownText, bank === b && { color: Colors.primary }]}>{b}</Text>
                {bank === b && <Feather name="check" size={16} color={Colors.primary} />}
              </TouchableOpacity>
            ))}
          </View>
        )}
        {bank === "Other" && (
          <TextInput style={[styles.input, { marginTop: 8 }]} value={customBank} onChangeText={setCustomBank} placeholder="Enter bank name" placeholderTextColor={Colors.textMuted} />
        )}

        {/* Last 4 Digits */}
        <Text style={styles.sectionLabel}>Last 4 Digits (optional)</Text>
        <TextInput style={styles.input} value={last4} onChangeText={t => setLast4(t.replace(/\D/g, "").slice(0, 4))} placeholder="1234" placeholderTextColor={Colors.textMuted} keyboardType="numeric" maxLength={4} />

        {/* Credit-specific */}
        {type === "credit" && (
          <>
            <Text style={styles.sectionLabel}>Credit Limit (optional)</Text>
            <TextInput style={styles.input} value={creditLimit} onChangeText={setCreditLimit} placeholder="e.g. 5000" placeholderTextColor={Colors.textMuted} keyboardType="numeric" />

            <Text style={styles.sectionLabel}>Payment Due Date</Text>
            <TouchableOpacity style={styles.picker} onPress={() => setShowDuePicker(!showDuePicker)}>
              <Text style={styles.pickerText}>{ordinal(dueDate)} of every month</Text>
              <Feather name={showDuePicker ? "chevron-up" : "chevron-down"} size={18} color={Colors.textMuted} />
            </TouchableOpacity>
            {showDuePicker && (
              <View style={styles.dropdown}>
                {DAYS.map(d => (
                  <TouchableOpacity key={d} style={[styles.dropdownItem, dueDate === d && { backgroundColor: `${Colors.primary}20` }]}
                    onPress={() => { setDueDate(d); setShowDuePicker(false); }}>
                    <Text style={[styles.dropdownText, dueDate === d && { color: Colors.primary }]}>{ordinal(d)}</Text>
                    {dueDate === d && <Feather name="check" size={16} color={Colors.primary} />}
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchLabel}>Payment Due Notification</Text>
                <Text style={styles.switchSub}>Get reminded 3 days before payment is due</Text>
              </View>
              <Switch value={dueDateNotification} onValueChange={setDueDateNotification} trackColor={{ true: Colors.primary }} thumbColor="#fff" />
            </View>
          </>
        )}

        {/* Debit-specific */}
        {type === "debit" && (
          <>
            <Text style={styles.sectionLabel}>Monthly Income / Paycheck (optional)</Text>
            <TextInput style={styles.input} value={income} onChangeText={setIncome} placeholder="e.g. 3500" placeholderTextColor={Colors.textMuted} keyboardType="numeric" />
            <Text style={styles.hint}>When set, a spending progress bar will track how much of your income you've used.</Text>
          </>
        )}

        {/* Reset Day */}
        <Text style={styles.sectionLabel}>Spending Reset Day</Text>
        <TouchableOpacity style={styles.picker} onPress={() => setShowResetPicker(!showResetPicker)}>
          <Text style={styles.pickerText}>{ordinal(resetDay)} of every month</Text>
          <Feather name={showResetPicker ? "chevron-up" : "chevron-down"} size={18} color={Colors.textMuted} />
        </TouchableOpacity>
        {showResetPicker && (
          <View style={styles.dropdown}>
            {DAYS.map(d => (
              <TouchableOpacity key={d} style={[styles.dropdownItem, resetDay === d && { backgroundColor: `${Colors.primary}20` }]}
                onPress={() => { setResetDay(d); setShowResetPicker(false); }}>
                <Text style={[styles.dropdownText, resetDay === d && { color: Colors.primary }]}>{ordinal(d)}</Text>
                {resetDay === d && <Feather name="check" size={16} color={Colors.primary} />}
              </TouchableOpacity>
            ))}
          </View>
        )}
        <Text style={styles.hint}>Spending resets automatically on this day each month.</Text>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingVertical: 14, gap: 12 },
  closeBtn: { width: 38, height: 38, borderRadius: 10, backgroundColor: Colors.card, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, fontFamily: "Inter_700Bold", fontSize: 18, color: Colors.text, textAlign: "center" },
  saveBtn: { backgroundColor: Colors.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12 },
  saveBtnText: { fontFamily: "Inter_700Bold", fontSize: 14, color: Colors.background },
  content: { paddingHorizontal: 20, paddingBottom: 40 },
  previewCard: { borderRadius: 20, padding: 22, marginBottom: 28, minHeight: 160, justifyContent: "space-between", shadowColor: "#000", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.2, shadowRadius: 12, elevation: 8 },
  previewBank: { fontFamily: "Inter_700Bold", fontSize: 14, color: "rgba(0,0,0,0.7)" },
  previewNickname: { fontFamily: "Inter_500Medium", fontSize: 12, color: "rgba(0,0,0,0.5)", marginTop: 2 },
  previewTypeBadge: { backgroundColor: "rgba(0,0,0,0.15)", borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
  previewTypeText: { fontFamily: "Inter_700Bold", fontSize: 9, color: "rgba(0,0,0,0.7)", letterSpacing: 1 },
  previewLast4: { fontFamily: "Inter_600SemiBold", fontSize: 16, color: "rgba(0,0,0,0.6)", letterSpacing: 3 },
  sectionLabel: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.textSecondary, marginBottom: 8, marginTop: 20 },
  typeToggle: { flexDirection: "row", gap: 12 },
  typeBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 12, borderRadius: 14, backgroundColor: Colors.card },
  typeBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.textMuted },
  colorRow: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  colorDot: { width: 36, height: 36, borderRadius: 18 },
  colorDotSelected: { borderWidth: 3, borderColor: "#fff", shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 4, elevation: 4 },
  emojiRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  emojiBtn: { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: Colors.card, borderWidth: 1.5, borderColor: "transparent" },
  input: { backgroundColor: Colors.card, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontFamily: "Inter_400Regular", fontSize: 16, color: Colors.text, borderWidth: 1, borderColor: Colors.border },
  picker: { flexDirection: "row", alignItems: "center", backgroundColor: Colors.card, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, borderWidth: 1, borderColor: Colors.border },
  pickerText: { flex: 1, fontFamily: "Inter_400Regular", fontSize: 16, color: Colors.text },
  dropdown: { backgroundColor: Colors.card, borderRadius: 14, borderWidth: 1, borderColor: Colors.border, overflow: "hidden", marginTop: 4, maxHeight: 240 },
  dropdownItem: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.border },
  dropdownText: { fontFamily: "Inter_400Regular", fontSize: 15, color: Colors.text },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: Colors.card, borderRadius: 14, padding: 16, marginTop: 12 },
  switchLabel: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.text },
  switchSub: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textMuted, marginTop: 2 },
  hint: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textMuted, marginTop: 6, lineHeight: 18 },
});
