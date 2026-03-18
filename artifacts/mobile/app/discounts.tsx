import React, { useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Platform, TextInput,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather, Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useFinance } from "@/context/FinanceContext";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import Colors from "@/constants/colors";

function tap() { if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }

const CATEGORY_COLORS: Record<string, string> = {
  cashback: Colors.primary,
  subscription: Colors.purple,
  grocery: "#4ADE80",
  dining: "#FB923C",
  transport: "#60A5FA",
  shopping: "#E879F9",
  utilities: "#FBBF24",
  entertainment: "#A78BFA",
  banking: Colors.primary,
  travel: "#34D399",
  general: Colors.textMuted,
};

const CARD_NETWORKS = [
  { id: "visa",       label: "Visa",             emoji: "💙", color: "#1A1F71", bg: "#1A1F7115" },
  { id: "mastercard", label: "Mastercard",        emoji: "🔴", color: "#EB001B", bg: "#EB001B15" },
  { id: "amex",       label: "American Express",  emoji: "🟦", color: "#007BC1", bg: "#007BC115" },
  { id: "other",      label: "Other / Debit",     emoji: "💳", color: Colors.textSecondary, bg: Colors.border + "40" },
];

const LOCATION_PRESETS = [
  "🇲🇽 México", "🇺🇸 USA", "🇪🇸 España", "🇦🇷 Argentina",
  "🇨🇴 Colombia", "🇨🇱 Chile", "🇵🇪 Perú", "🇧🇷 Brasil",
];

const BANK_PRESETS = [
  "BBVA", "Santander", "Banamex / Citibanamex", "Nu / Nubank",
  "HSBC", "Banorte", "Chase", "Bank of America", "Wells Fargo", "Otro",
];

interface Discount {
  title: string;
  description: string;
  category: string;
  estimatedSavings: string;
  emoji: string;
  actionText: string;
  specificTo?: string;
}

export default function DiscountsScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { transactions, goals } = useFinance();

  const [loading, setLoading] = useState(false);
  const [discounts, setDiscounts] = useState<Discount[]>([]);
  const [fetched, setFetched] = useState(false);

  // Form state
  const [location, setLocation] = useState("");
  const [locationInput, setLocationInput] = useState("");
  const [bank, setBank] = useState("");
  const [bankInput, setBankInput] = useState("");
  const [cardNetwork, setCardNetwork] = useState("");
  const [showBankInput, setShowBankInput] = useState(false);
  const [showLocInput, setShowLocInput] = useState(false);

  const effectiveLocation = locationInput || location;
  const effectiveBank = bankInput || bank;
  const isReady = effectiveLocation.trim().length > 0 && cardNetwork.length > 0;

  async function findDiscounts() {
    if (!isReady) return;
    setLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const expenses = transactions.filter(t => t.type === "expense");
      const monthly = expenses.reduce((a, t) => a + t.amount, 0);
      const cats: Record<string, number> = {};
      expenses.forEach(t => { cats[t.category] = (cats[t.category] || 0) + t.amount; });
      const top = Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([c]) => c);

      const res = await api.ai.findDiscounts({
        location: effectiveLocation,
        bank: effectiveBank || "not specified",
        cardNetwork,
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

  function reset() {
    setFetched(false);
    setDiscounts([]);
  }

  const networkObj = CARD_NETWORKS.find(n => n.id === cardNetwork);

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
        <View style={styles.aiBadge}>
          <Ionicons name="sparkles" size={14} color={Colors.background} />
          <Text style={styles.aiBadgeText}>AI</Text>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 30 }]}
        keyboardShouldPersistTaps="handled">

        {!fetched ? (
          <>
            {/* Intro */}
            <View style={styles.introCard}>
              <Text style={{ fontSize: 36 }}>🏷️</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.introTitle}>Find your best deals</Text>
                <Text style={styles.introSub}>
                  Tell us where you are, your bank, and your card — and the AI will find deals built exactly for you.
                </Text>
              </View>
            </View>

            {/* ── Location ── */}
            <View style={styles.formSection}>
              <View style={styles.formSectionHeader}>
                <View style={[styles.formIcon, { backgroundColor: "#60A5FA20" }]}>
                  <Feather name="map-pin" size={16} color="#60A5FA" />
                </View>
                <Text style={styles.formLabel}>Your location</Text>
              </View>
              <Text style={styles.formHint}>So the AI can find local offers, apps, and regional deals</Text>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                <View style={{ flexDirection: "row", gap: 8, paddingBottom: 4 }}>
                  {LOCATION_PRESETS.map(l => (
                    <TouchableOpacity key={l}
                      style={[styles.chip, location === l && styles.chipActive]}
                      onPress={() => { tap(); setLocation(l); setLocationInput(""); setShowLocInput(false); }}>
                      <Text style={[styles.chipText, location === l && { color: Colors.primary }]}>{l}</Text>
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity
                    style={[styles.chip, showLocInput && styles.chipActive]}
                    onPress={() => { tap(); setShowLocInput(v => !v); setLocation(""); }}>
                    <Feather name="edit-3" size={12} color={showLocInput ? Colors.primary : Colors.textMuted} />
                    <Text style={[styles.chipText, showLocInput && { color: Colors.primary }]}>Otra ciudad</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>

              {showLocInput && (
                <TextInput
                  style={styles.textInput}
                  placeholder="Ej: Monterrey, Ciudad de México, Madrid…"
                  placeholderTextColor={Colors.textMuted}
                  value={locationInput}
                  onChangeText={setLocationInput}
                />
              )}

              {effectiveLocation.length > 0 && (
                <View style={styles.selectedBadge}>
                  <Feather name="check-circle" size={13} color={Colors.primary} />
                  <Text style={styles.selectedBadgeText}>{effectiveLocation}</Text>
                </View>
              )}
            </View>

            {/* ── Bank ── */}
            <View style={styles.formSection}>
              <View style={styles.formSectionHeader}>
                <View style={[styles.formIcon, { backgroundColor: `${Colors.gold}20` }]}>
                  <Feather name="credit-card" size={16} color={Colors.gold} />
                </View>
                <Text style={styles.formLabel}>Your bank <Text style={styles.optionalLabel}>(optional)</Text></Text>
              </View>
              <Text style={styles.formHint}>Helps the AI find bank-specific cashback and loyalty programs</Text>

              <View style={styles.bankGrid}>
                {BANK_PRESETS.map(b => (
                  <TouchableOpacity key={b}
                    style={[styles.bankChip, bank === b && styles.chipActive]}
                    onPress={() => {
                      tap();
                      if (b === "Otro") { setShowBankInput(true); setBank(""); }
                      else { setBank(b); setBankInput(""); setShowBankInput(false); }
                    }}>
                    <Text style={[styles.chipText, bank === b && { color: Colors.primary }]}>{b}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {(showBankInput || bank === "") && (
                <TextInput
                  style={[styles.textInput, { marginTop: 10 }]}
                  placeholder="Nombre de tu banco…"
                  placeholderTextColor={Colors.textMuted}
                  value={bankInput}
                  onChangeText={setBankInput}
                />
              )}

              {effectiveBank.length > 0 && !showBankInput && (
                <View style={styles.selectedBadge}>
                  <Feather name="check-circle" size={13} color={Colors.gold} />
                  <Text style={[styles.selectedBadgeText, { color: Colors.gold }]}>{effectiveBank}</Text>
                </View>
              )}
            </View>

            {/* ── Card Network ── */}
            <View style={styles.formSection}>
              <View style={styles.formSectionHeader}>
                <View style={[styles.formIcon, { backgroundColor: `${Colors.primary}20` }]}>
                  <Feather name="layers" size={16} color={Colors.primary} />
                </View>
                <Text style={styles.formLabel}>Card network <Text style={styles.requiredLabel}>*</Text></Text>
              </View>
              <Text style={styles.formHint}>Each network has unique perks — Visa Offers, Mastercard Priceless Cities, Amex Offers…</Text>

              <View style={styles.networkGrid}>
                {CARD_NETWORKS.map(n => (
                  <TouchableOpacity key={n.id}
                    style={[styles.networkCard, cardNetwork === n.id && { borderColor: n.color, backgroundColor: n.bg }]}
                    onPress={() => { tap(); setCardNetwork(n.id); }}>
                    <Text style={{ fontSize: 28 }}>{n.emoji}</Text>
                    <Text style={[styles.networkLabel, cardNetwork === n.id && { color: n.color }]}>{n.label}</Text>
                    {cardNetwork === n.id && (
                      <View style={[styles.networkCheck, { backgroundColor: n.color }]}>
                        <Feather name="check" size={10} color="#fff" />
                      </View>
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Spending summary pill */}
            {transactions.filter(t => t.type === "expense").length > 0 && (
              <View style={styles.contextPill}>
                <Ionicons name="analytics-outline" size={16} color={Colors.primary} />
                <Text style={styles.contextPillText}>
                  Also using your {transactions.filter(t => t.type === "expense").length} transactions to personalize deals
                </Text>
              </View>
            )}

            {/* Find button */}
            <TouchableOpacity
              style={[styles.findBtn, !isReady && { opacity: 0.45 }]}
              onPress={findDiscounts}
              disabled={!isReady || loading}>
              <Ionicons name="sparkles" size={20} color={Colors.background} />
              <Text style={styles.findBtnText}>
                {isReady
                  ? `Find My ${networkObj?.label ?? "Card"} Deals in ${effectiveLocation.replace(/🇲🇽|🇺🇸|🇪🇸|🇦🇷|🇨🇴|🇨🇱|🇵🇪|🇧🇷/g, "").trim()}`
                  : "Select location & card to continue"}
              </Text>
            </TouchableOpacity>

            {!isReady && (
              <Text style={styles.requiredNote}>* Location and card network are required</Text>
            )}
          </>
        ) : null}

        {loading && (
          <View style={styles.loadingCard}>
            <ActivityIndicator color={Colors.primary} size="large" />
            <Text style={styles.loadingTitle}>Searching for deals…</Text>
            <Text style={styles.loadingSub}>
              Looking for {networkObj?.label} deals{effectiveBank ? ` with ${effectiveBank}` : ""} in {effectiveLocation.replace(/🇲🇽|🇺🇸|🇪🇸|🇦🇷|🇨🇴|🇨🇱|🇵🇪|🇧🇷/g, "").trim()}
            </Text>
          </View>
        )}

        {fetched && !loading && (
          <>
            {/* Context summary */}
            <View style={styles.contextSummary}>
              <Text style={{ fontSize: 24 }}>{networkObj?.emoji ?? "💳"}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.contextSummaryTitle}>Deals for your profile</Text>
                <Text style={styles.contextSummaryText}>
                  {[effectiveBank, networkObj?.label, effectiveLocation.replace(/🇲🇽|🇺🇸|🇪🇸|🇦🇷|🇨🇴|🇨🇱|🇵🇪|🇧🇷/g, "").trim()].filter(Boolean).join(" · ")}
                </Text>
              </View>
              <TouchableOpacity onPress={reset} style={styles.changeBtn}>
                <Feather name="edit-3" size={13} color={Colors.primary} />
                <Text style={styles.changeBtnText}>Change</Text>
              </TouchableOpacity>
            </View>

            {discounts.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={{ fontSize: 40 }}>🔍</Text>
                <Text style={styles.emptyText}>No deals found. Try adjusting your location or bank details.</Text>
                <TouchableOpacity style={styles.retryBtn} onPress={reset}>
                  <Text style={styles.retryBtnText}>Try again</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                {discounts.map((d, i) => {
                  const color = CATEGORY_COLORS[d.category] || Colors.primary;
                  return (
                    <View key={i} style={[styles.discountCard, { borderLeftColor: color }]}>
                      <View style={styles.discountTop}>
                        <Text style={{ fontSize: 30 }}>{d.emoji}</Text>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.discountTitle}>{d.title}</Text>
                          <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap", marginTop: 5 }}>
                            <View style={[styles.catBadge, { backgroundColor: `${color}22` }]}>
                              <Text style={[styles.catBadgeText, { color }]}>{d.category}</Text>
                            </View>
                            {d.specificTo && (
                              <View style={[styles.catBadge, { backgroundColor: `${Colors.gold}22` }]}>
                                <Text style={[styles.catBadgeText, { color: Colors.gold }]}>{d.specificTo}</Text>
                              </View>
                            )}
                          </View>
                        </View>
                        <View style={[styles.savingsBadge]}>
                          <Text style={styles.savingsText}>{d.estimatedSavings}</Text>
                        </View>
                      </View>
                      <Text style={styles.discountDesc}>{d.description}</Text>
                      <View style={[styles.actionBtn, { borderColor: color }]}>
                        <Text style={[styles.actionBtnText, { color }]}>{d.actionText}</Text>
                        <Feather name="arrow-right" size={13} color={color} />
                      </View>
                    </View>
                  );
                })}

                <TouchableOpacity style={styles.refreshBtn} onPress={findDiscounts}>
                  <Feather name="refresh-cw" size={16} color={Colors.primary} />
                  <Text style={styles.refreshBtnText}>Find more deals</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.resetBtn} onPress={reset}>
                  <Feather name="edit-3" size={14} color={Colors.textMuted} />
                  <Text style={styles.resetBtnText}>Change my profile & search again</Text>
                </TouchableOpacity>
              </>
            )}
          </>
        )}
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

  content: { paddingHorizontal: 20, gap: 14 },

  introCard: { flexDirection: "row", alignItems: "flex-start", gap: 14, backgroundColor: Colors.card, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: Colors.border },
  introTitle: { fontFamily: "Inter_700Bold", fontSize: 16, color: Colors.text, marginBottom: 6 },
  introSub: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary, lineHeight: 19 },

  formSection: { backgroundColor: Colors.card, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: Colors.border, gap: 6 },
  formSectionHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 2 },
  formIcon: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  formLabel: { fontFamily: "Inter_700Bold", fontSize: 15, color: Colors.text },
  formHint: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textMuted, lineHeight: 18, marginBottom: 8 },
  optionalLabel: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textMuted },
  requiredLabel: { color: Colors.primary },

  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: Colors.background, borderWidth: 1, borderColor: Colors.border, flexDirection: "row", alignItems: "center", gap: 5 },
  chipActive: { borderColor: Colors.primary, backgroundColor: `${Colors.primary}12` },
  chipText: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.textSecondary },

  bankGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  bankChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, backgroundColor: Colors.background, borderWidth: 1, borderColor: Colors.border },

  textInput: {
    backgroundColor: Colors.background, borderRadius: 12, borderWidth: 1, borderColor: Colors.border,
    paddingHorizontal: 14, paddingVertical: 12, fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.text,
  },

  selectedBadge: { flexDirection: "row", alignItems: "center", gap: 6, paddingTop: 6 },
  selectedBadgeText: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.primary },

  networkGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 4 },
  networkCard: {
    flex: 1, minWidth: "45%", alignItems: "center", gap: 8, padding: 16,
    backgroundColor: Colors.background, borderRadius: 16, borderWidth: 1.5, borderColor: Colors.border,
    position: "relative",
  },
  networkLabel: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.text, textAlign: "center" },
  networkCheck: { position: "absolute", top: 8, right: 8, width: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center" },

  contextPill: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: `${Colors.primary}10`, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: `${Colors.primary}25` },
  contextPillText: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textSecondary, flex: 1 },

  findBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: Colors.primary, borderRadius: 16, paddingVertical: 17 },
  findBtnText: { fontFamily: "Inter_700Bold", fontSize: 15, color: Colors.background, textAlign: "center", flex: 1 },
  requiredNote: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textMuted, textAlign: "center" },

  loadingCard: { backgroundColor: Colors.card, borderRadius: 20, padding: 40, alignItems: "center", gap: 14, borderWidth: 1, borderColor: Colors.border },
  loadingTitle: { fontFamily: "Inter_600SemiBold", fontSize: 17, color: Colors.text },
  loadingSub: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary, textAlign: "center", lineHeight: 20 },

  contextSummary: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: Colors.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: Colors.border },
  contextSummaryTitle: { fontFamily: "Inter_700Bold", fontSize: 14, color: Colors.text, marginBottom: 3 },
  contextSummaryText: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textSecondary },
  changeBtn: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: `${Colors.primary}15` },
  changeBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 12, color: Colors.primary },

  emptyCard: { backgroundColor: Colors.card, borderRadius: 16, padding: 30, alignItems: "center", gap: 12, borderWidth: 1, borderColor: Colors.border },
  emptyText: { fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.textSecondary, textAlign: "center" },
  retryBtn: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12, backgroundColor: `${Colors.primary}15`, borderWidth: 1, borderColor: `${Colors.primary}30` },
  retryBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.primary },

  discountCard: { backgroundColor: Colors.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: Colors.border, borderLeftWidth: 3, gap: 10 },
  discountTop: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  discountTitle: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.text },
  catBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, alignSelf: "flex-start" },
  catBadgeText: { fontFamily: "Inter_600SemiBold", fontSize: 10, textTransform: "capitalize" },
  savingsBadge: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: `${Colors.primary}20` },
  savingsText: { fontFamily: "Inter_700Bold", fontSize: 12, color: Colors.primary },
  discountDesc: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary, lineHeight: 19 },
  actionBtn: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, alignSelf: "flex-start" },
  actionBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 13 },

  refreshBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1, borderColor: `${Colors.primary}40`, borderRadius: 14, paddingVertical: 14 },
  refreshBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.primary },

  resetBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  resetBtnText: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textMuted },
});
