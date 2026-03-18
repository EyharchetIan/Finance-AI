import React, { useState, useCallback, useRef } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  FlatList, Dimensions, Alert, RefreshControl, Platform, Share,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather, Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import Colors from "@/constants/colors";

const { width } = Dimensions.get("window");
const CARD_W = width - 64;
const CARD_H = 200;

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

function ordinal(n: number) {
  const s = ["th","st","nd","rd"];
  const v = n % 100;
  return n + (s[(v-20)%10] || s[v] || s[0]);
}

function daysUntil(dayOfMonth: number) {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth(), dayOfMonth);
  if (target <= now) target.setMonth(target.getMonth() + 1);
  return Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

function CardVisual({ card, isSelected }: { card: any; isSelected: boolean }) {
  const limit = card.creditLimit || card.income || 0;
  const pct = limit > 0 ? Math.min(1, card.currentSpending / limit) : 0;
  const isOver = pct >= 1;

  return (
    <View style={[styles.cardVisual, { backgroundColor: card.color, opacity: isSelected ? 1 : 0.6 }]}>
      <View style={styles.cardTop}>
        <View>
          <Text style={styles.cardBank}>{card.bank}</Text>
          <Text style={styles.cardNickname}>{card.nickname}</Text>
        </View>
        <View style={styles.cardTypeBadge}>
          <Text style={styles.cardTypeText}>{card.type === "credit" ? "CREDIT" : "DEBIT"}</Text>
        </View>
      </View>

      <Text style={styles.cardEmoji}>{card.emoji}</Text>

      <View style={styles.cardBottom}>
        {card.last4 && <Text style={styles.cardLast4}>•••• {card.last4}</Text>}
        <View style={{ flex: 1 }} />
        <Text style={[styles.cardSpending, isOver && { color: "#FF6B6B" }]}>
          {formatCurrency(card.currentSpending)}
          {limit > 0 && <Text style={{ opacity: 0.7, fontSize: 12 }}> / {formatCurrency(limit)}</Text>}
        </Text>
      </View>

      {limit > 0 && (
        <View style={styles.cardProgressBar}>
          <View style={[styles.cardProgressFill, { width: `${pct * 100}%`, backgroundColor: isOver ? "#FF6B6B" : "rgba(255,255,255,0.9)" }]} />
        </View>
      )}
    </View>
  );
}

export default function CardsScreen() {
  const insets = useSafeAreaInsets();
  const { token, user } = useAuth();
  const qc = useQueryClient();
  const [selectedIdx, setSelectedIdx] = useState(0);
  const flatRef = useRef<FlatList>(null);

  const { data: cards = [], isLoading, refetch } = useQuery({
    queryKey: ["cards"],
    queryFn: () => api.cards.list(token),
    enabled: !!token,
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => api.cards.delete(id, token),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["cards"] }); setSelectedIdx(0); },
  });

  const resetMut = useMutation({
    mutationFn: (id: number) => api.cards.reset(id, token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["cards"] }),
  });

  const selected: any = cards[selectedIdx] ?? null;

  function onCardScroll(e: any) {
    const idx = Math.round(e.nativeEvent.contentOffset.x / (CARD_W + 24));
    if (idx !== selectedIdx) {
      setSelectedIdx(idx);
      if (Platform.OS !== "web") Haptics.selectionAsync();
    }
  }

  function confirmDelete(card: any) {
    Alert.alert("Delete Card", `Remove "${card.nickname}"?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteMut.mutate(card.id) },
    ]);
  }

  function confirmReset(card: any) {
    Alert.alert("Reset Spending", `Reset spending on "${card.nickname}" to $0?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Reset", style: "destructive", onPress: () => resetMut.mutate(card.id) },
    ]);
  }

  async function handleShare() {
    try {
      await Share.share({
        message: `Check out my savings progress on SmartMoney! 💰 I'm tracking my finances and hitting my goals. Download SmartMoney to start your journey!`,
        title: "SmartMoney Progress",
      });
    } catch {}
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 0) }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>My Cards</Text>
        <TouchableOpacity onPress={() => router.push("/add-card")} style={styles.addBtn}>
          <Feather name="plus" size={22} color={Colors.background} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refetch} tintColor={Colors.primary} />}>

        {cards.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={{ fontSize: 56, textAlign: "center" }}>💳</Text>
            <Text style={styles.emptyTitle}>No Cards Yet</Text>
            <Text style={styles.emptySubtitle}>Add your first card to track spending per account</Text>
            <TouchableOpacity style={styles.emptyAddBtn} onPress={() => router.push("/add-card")}>
              <Feather name="plus" size={18} color={Colors.background} />
              <Text style={styles.emptyAddText}>Add Your First Card</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <FlatList
              ref={flatRef}
              data={cards}
              horizontal
              pagingEnabled={false}
              snapToInterval={CARD_W + 24}
              decelerationRate="fast"
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 32, gap: 24, paddingVertical: 8 }}
              onMomentumScrollEnd={onCardScroll}
              keyExtractor={c => c.id.toString()}
              renderItem={({ item, index }) => (
                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={() => {
                    setSelectedIdx(index);
                    flatRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 });
                  }}
                >
                  <CardVisual card={item} isSelected={index === selectedIdx} />
                </TouchableOpacity>
              )}
            />

            <View style={styles.dotsRow}>
              {cards.map((_: any, i: number) => (
                <View key={i} style={[styles.dot, i === selectedIdx && { backgroundColor: selected?.color || Colors.primary, width: 16 }]} />
              ))}
            </View>

            {selected && <CardDetail card={selected} onDelete={() => confirmDelete(selected)} onReset={() => confirmReset(selected)} onEdit={() => router.push({ pathname: "/add-card", params: { id: selected.id } })} />}
          </>
        )}

        <View style={styles.inviteSection}>
          <TouchableOpacity style={styles.inviteBtn} onPress={handleShare}>
            <Feather name="share-2" size={18} color={Colors.primary} />
            <Text style={styles.inviteBtnText}>Invite Friends & Share Progress</Text>
            <Feather name="chevron-right" size={16} color={Colors.textMuted} />
          </TouchableOpacity>
        </View>

      </ScrollView>
    </View>
  );
}

function CardDetail({ card, onDelete, onReset, onEdit }: any) {
  const limit = card.creditLimit || card.income || 0;
  const pct = limit > 0 ? Math.min(1, card.currentSpending / limit) : 0;
  const isOver = pct >= 1;
  const isCredit = card.type === "credit";

  const dueIn = card.dueDate ? daysUntil(card.dueDate) : null;
  const resetIn = daysUntil(card.resetDay);

  return (
    <View style={styles.detail}>
      <View style={styles.detailHeader}>
        <Text style={styles.detailTitle}>Card Overview</Text>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <TouchableOpacity onPress={onEdit}>
            <Feather name="edit-2" size={18} color={Colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={onDelete}>
            <Feather name="trash-2" size={18} color={Colors.red} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.statGrid}>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>Spent this cycle</Text>
          <Text style={[styles.statValue, { color: isOver ? Colors.red : Colors.text }]}>
            {formatCurrency(card.currentSpending)}
          </Text>
        </View>
        {limit > 0 && (
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>{isCredit ? "Credit limit" : "Monthly income"}</Text>
            <Text style={styles.statValue}>{formatCurrency(limit)}</Text>
          </View>
        )}
        {limit > 0 && (
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Remaining</Text>
            <Text style={[styles.statValue, { color: Colors.primary }]}>
              {formatCurrency(Math.max(0, limit - card.currentSpending))}
            </Text>
          </View>
        )}
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>Resets in</Text>
          <Text style={styles.statValue}>{resetIn}d</Text>
        </View>
      </View>

      {limit > 0 && (
        <View style={styles.progressSection}>
          <View style={styles.progressHeader}>
            <Text style={styles.progressLabel}>
              {isCredit ? "Credit used" : "Income used"}
            </Text>
            <Text style={[styles.progressPct, { color: isOver ? Colors.red : Colors.primary }]}>
              {Math.round(pct * 100)}%
            </Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, {
              width: `${pct * 100}%` as any,
              backgroundColor: isOver ? Colors.red : pct > 0.8 ? Colors.gold : Colors.primary,
            }]} />
          </View>
        </View>
      )}

      {isCredit && card.dueDate && (
        <View style={[styles.dueDateCard, { borderColor: dueIn! <= 3 ? Colors.red : Colors.border }]}>
          <Feather name="calendar" size={18} color={dueIn! <= 3 ? Colors.red : Colors.gold} />
          <View style={{ flex: 1 }}>
            <Text style={styles.dueTitle}>Payment Due</Text>
            <Text style={[styles.dueSubtitle, { color: dueIn! <= 3 ? Colors.red : Colors.textSecondary }]}>
              {ordinal(card.dueDate)} of every month · {dueIn} day{dueIn !== 1 ? "s" : ""} away
            </Text>
          </View>
          {card.dueDateNotification && (
            <View style={styles.notifBadge}>
              <Feather name="bell" size={12} color={Colors.primary} />
            </View>
          )}
        </View>
      )}

      {!isCredit && (
        <View style={styles.dueDateCard}>
          <Feather name="refresh-cw" size={18} color={Colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.dueTitle}>Auto Reset</Text>
            <Text style={styles.dueSubtitle}>
              Resets on the {ordinal(card.resetDay)} — {resetIn} day{resetIn !== 1 ? "s" : ""} away
            </Text>
          </View>
        </View>
      )}

      <TouchableOpacity style={styles.resetBtn} onPress={onReset}>
        <Feather name="refresh-cw" size={16} color={Colors.gold} />
        <Text style={styles.resetBtnText}>Reset Spending Manually</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingVertical: 16, gap: 12 },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Colors.card, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, fontFamily: "Inter_700Bold", fontSize: 22, color: Colors.text, textAlign: "center" },
  addBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Colors.primary, alignItems: "center", justifyContent: "center" },
  cardVisual: {
    width: CARD_W, height: CARD_H, borderRadius: 24, padding: 24,
    justifyContent: "space-between",
    shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.3, shadowRadius: 16, elevation: 10,
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  cardBank: { fontFamily: "Inter_700Bold", fontSize: 14, color: "rgba(0,0,0,0.7)" },
  cardNickname: { fontFamily: "Inter_500Medium", fontSize: 12, color: "rgba(0,0,0,0.5)", marginTop: 2 },
  cardTypeBadge: { backgroundColor: "rgba(0,0,0,0.15)", borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
  cardTypeText: { fontFamily: "Inter_700Bold", fontSize: 9, color: "rgba(0,0,0,0.7)", letterSpacing: 1 },
  cardEmoji: { fontSize: 32, textAlign: "center" },
  cardBottom: { flexDirection: "row", alignItems: "flex-end" },
  cardLast4: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: "rgba(0,0,0,0.6)", letterSpacing: 2 },
  cardSpending: { fontFamily: "Inter_700Bold", fontSize: 18, color: "#000" },
  cardProgressBar: { height: 4, backgroundColor: "rgba(0,0,0,0.15)", borderRadius: 2, marginTop: 8, overflow: "hidden" },
  cardProgressFill: { height: 4, borderRadius: 2 },
  dotsRow: { flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 12, marginBottom: 4 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.border },
  emptyWrap: { alignItems: "center", paddingVertical: 80, paddingHorizontal: 40 },
  emptyTitle: { fontFamily: "Inter_700Bold", fontSize: 22, color: Colors.text, marginTop: 16, marginBottom: 8 },
  emptySubtitle: { fontFamily: "Inter_400Regular", fontSize: 15, color: Colors.textSecondary, textAlign: "center", marginBottom: 32 },
  emptyAddBtn: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: Colors.primary, paddingHorizontal: 24, paddingVertical: 14, borderRadius: 16 },
  emptyAddText: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.background },
  detail: { marginHorizontal: 20, marginTop: 20, backgroundColor: Colors.card, borderRadius: 20, padding: 20 },
  detailHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  detailTitle: { fontFamily: "Inter_700Bold", fontSize: 16, color: Colors.text },
  statGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 16 },
  statBox: { flex: 1, minWidth: "40%", backgroundColor: Colors.background, borderRadius: 12, padding: 12 },
  statLabel: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textMuted, marginBottom: 4 },
  statValue: { fontFamily: "Inter_700Bold", fontSize: 18, color: Colors.text },
  progressSection: { marginBottom: 16 },
  progressHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
  progressLabel: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.textSecondary },
  progressPct: { fontFamily: "Inter_700Bold", fontSize: 13 },
  progressTrack: { height: 8, backgroundColor: Colors.border, borderRadius: 4, overflow: "hidden" },
  progressFill: { height: 8, borderRadius: 4 },
  dueDateCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, backgroundColor: Colors.background, borderRadius: 14, borderWidth: 1, borderColor: Colors.border, marginBottom: 12 },
  dueTitle: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.text },
  dueSubtitle: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  notifBadge: { width: 26, height: 26, borderRadius: 13, backgroundColor: `${Colors.primary}22`, alignItems: "center", justifyContent: "center" },
  resetBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 12, backgroundColor: `${Colors.gold}15`, borderRadius: 12 },
  resetBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.gold },
  inviteSection: { marginHorizontal: 20, marginTop: 24, marginBottom: 40 },
  inviteBtn: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: Colors.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: `${Colors.primary}30` },
  inviteBtnText: { flex: 1, fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.text },
});
