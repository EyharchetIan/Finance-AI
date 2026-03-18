import React, { useState, useCallback } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Switch, Modal, Platform, Alert, ActivityIndicator, Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather, Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { useFinance } from "@/context/FinanceContext";
import { useLanguage } from "@/context/LanguageContext";
import { useBackground, PRESET_BACKGROUNDS } from "@/context/BackgroundContext";
import { api } from "@/lib/api";
import Colors from "@/constants/colors";

function tap(style: "light" | "medium" = "light") {
  if (Platform.OS !== "web") Haptics.impactAsync(
    style === "medium" ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light
  );
}

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

function SectionHeader({ emoji, label, sublabel }: { emoji: string; label: string; sublabel?: string }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={{ fontSize: 18 }}>{emoji}</Text>
      <View>
        <Text style={styles.sectionTitle}>{label}</Text>
        {sublabel && <Text style={styles.sectionSub}>{sublabel}</Text>}
      </View>
    </View>
  );
}

function HubRow({ icon, iconColor, label, sublabel, onPress, right, destructive }: {
  icon: string; iconColor: string; label: string; sublabel?: string;
  onPress?: () => void; right?: React.ReactNode; destructive?: boolean;
}) {
  return (
    <TouchableOpacity
      style={styles.hubRow}
      onPress={() => { tap(); onPress?.(); }}
      activeOpacity={onPress ? 0.7 : 1}
      disabled={!onPress && !right}
    >
      <View style={[styles.hubRowIcon, { backgroundColor: `${iconColor}18` }]}>
        <Feather name={icon as any} size={17} color={iconColor} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.hubRowLabel, destructive && { color: Colors.red }]}>{label}</Text>
        {sublabel && <Text style={styles.hubRowSublabel}>{sublabel}</Text>}
      </View>
      {right ?? (onPress ? <Feather name="chevron-right" size={16} color={Colors.textMuted} /> : null)}
    </TouchableOpacity>
  );
}

function ConfirmModal({ visible, title, body, onConfirm, onCancel, confirmLabel, loading }: {
  visible: boolean; title: string; body: string;
  onConfirm: () => void; onCancel: () => void; confirmLabel: string; loading?: boolean;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.confirmBox}>
          <Text style={{ fontSize: 32, textAlign: "center", marginBottom: 10 }}>⚠️</Text>
          <Text style={styles.confirmTitle}>{title}</Text>
          <Text style={styles.confirmBody}>{body}</Text>
          <View style={styles.confirmBtns}>
            <TouchableOpacity style={styles.confirmCancel} onPress={onCancel}>
              <Text style={styles.confirmCancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.confirmDestruct} onPress={onConfirm} disabled={loading}>
              {loading ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.confirmDestructText}>{confirmLabel}</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export default function ControlHubScreen() {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const { token } = useAuth();
  const { transactions, goals, budget, healthScore, monthlySpending, activeCardId, setActiveCardId, refetchAll } = useFinance();
  const { lang, setLang, t } = useLanguage();
  const { backgroundId, setPreset, setCustomPhoto, clearBackground } = useBackground();
  const qc = useQueryClient();

  const { data: cards = [] } = useQuery({ queryKey: ["cards"], queryFn: () => api.cards.list(token), enabled: !!token });

  // Notification toggles (local, persisted via AsyncStorage in a real app)
  const [budgetAlerts, setBudgetAlerts] = useState(true);
  const [subAlerts, setSubAlerts] = useState(true);
  const [impulseAlerts, setImpulseAlerts] = useState(false);
  const [weeklyReport, setWeeklyReport] = useState(true);

  // Reset modals
  const [resetModal, setResetModal] = useState<"month" | "all" | "card" | null>(null);
  const [resetting, setResetting] = useState(false);

  const initial = (user?.firstName ?? user?.email ?? "U")[0]?.toUpperCase() ?? "U";
  const displayName = user ? `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.email || "User" : "Guest";
  const totalIncome = budget?.totalIncome ?? 0;

  async function handleReset(type: "month" | "all" | "card") {
    setResetting(true);
    try {
      if (type === "month") await api.reset.monthExpenses(token);
      else if (type === "all") await api.reset.allExpenses(token);
      else if (type === "card" && activeCardId) await api.reset.cardExpenses(activeCardId, token);
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["budget"] });
      setResetModal(null);
    } catch {
      Alert.alert("Error", "Could not reset data. Try again.");
    } finally {
      setResetting(false);
    }
  }

  const cardTypeName = (c: any) => `${c.bank} ${c.type === "credit" ? "Credit" : "Debit"} ${c.last4 ? `·${c.last4}` : ""}`.trim();

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => { tap(); router.back(); }} style={styles.closeBtn}>
          <Feather name="x" size={20} color={Colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.hubTitle}>{t("controlHub")}</Text>
          <Text style={styles.hubSub}>{t("controlHubSub")}</Text>
        </View>
        <View style={styles.miniAvatar}>
          <Text style={styles.miniAvatarText}>{initial}</Text>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarBig}>
            <Text style={styles.avatarBigText}>{initial}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.profileName}>{displayName}</Text>
            <Text style={styles.profileEmail}>{user?.email ?? "Not signed in"}</Text>
          </View>
          <TouchableOpacity onPress={() => { tap(); router.push("/onboarding"); }} style={styles.editBtn}>
            <Feather name="edit-3" size={14} color={Colors.primary} />
            <Text style={styles.editBtnText}>Edit</Text>
          </TouchableOpacity>
        </View>

        {/* Stats row */}
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{formatCurrency(monthlySpending)}</Text>
            <Text style={styles.statLbl}>{t("totalSpent")}</Text>
          </View>
          <View style={[styles.statBox, { borderLeftWidth: 1, borderRightWidth: 1, borderColor: Colors.border }]}>
            <Text style={styles.statVal}>{formatCurrency(totalIncome)}</Text>
            <Text style={styles.statLbl}>{t("income")}</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statVal, { color: healthScore >= 70 ? Colors.primary : healthScore >= 40 ? Colors.gold : Colors.red }]}>
              {healthScore}
            </Text>
            <Text style={styles.statLbl}>{t("healthScore")}</Text>
          </View>
        </View>

        {/* ── Language ── */}
        <View style={styles.section}>
          <SectionHeader emoji="🌐" label={t("language")} sublabel={t("languageSub")} />
          <View style={styles.langRow}>
            <TouchableOpacity
              style={[styles.langChip, lang === "en" && styles.langChipActive]}
              onPress={() => { tap(); setLang("en"); }}>
              <Text style={{ fontSize: 20 }}>🇺🇸</Text>
              <Text style={[styles.langText, lang === "en" && { color: Colors.primary }]}>{t("english")}</Text>
              {lang === "en" && <Feather name="check" size={14} color={Colors.primary} />}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.langChip, lang === "es" && styles.langChipActive]}
              onPress={() => { tap(); setLang("es"); }}>
              <Text style={{ fontSize: 20 }}>🇲🇽</Text>
              <Text style={[styles.langText, lang === "es" && { color: Colors.primary }]}>{t("spanish")}</Text>
              {lang === "es" && <Feather name="check" size={14} color={Colors.primary} />}
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Appearance ── */}
        <View style={styles.section}>
          <SectionHeader emoji="🎨" label="Appearance" sublabel="Customize your dashboard background" />
          <View style={styles.bgGrid}>
            {PRESET_BACKGROUNDS.map(bg => (
              <TouchableOpacity
                key={bg.id}
                style={[styles.bgSwatch, backgroundId === bg.id && styles.bgSwatchActive]}
                onPress={() => { tap(); setPreset(bg.id); }}
              >
                {bg.source ? (
                  <Image source={bg.source} style={styles.bgSwatchImg} />
                ) : (
                  <View style={[styles.bgSwatchImg, { backgroundColor: Colors.background, alignItems: "center", justifyContent: "center" }]}>
                    <Feather name="minus" size={16} color={Colors.textMuted} />
                  </View>
                )}
                <Text style={[styles.bgSwatchLabel, backgroundId === bg.id && { color: Colors.primary }]} numberOfLines={1}>{bg.label}</Text>
                {backgroundId === bg.id && (
                  <View style={styles.bgCheckBadge}><Feather name="check" size={10} color={Colors.background} /></View>
                )}
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={styles.bgSwatch}
              onPress={async () => {
                try {
                  const { default: ImagePicker } = await import("expo-image-picker");
                  const result = await ImagePicker.launchImageLibraryAsync({
                    mediaTypes: ImagePicker.MediaTypeOptions.Images,
                    allowsEditing: true,
                    aspect: [9, 16],
                    quality: 0.7,
                  });
                  if (!result.canceled && result.assets[0]) {
                    setCustomPhoto(result.assets[0].uri);
                    tap("medium");
                  }
                } catch {
                  Alert.alert("Photo Library", "Could not access photos. Check permissions.");
                }
              }}
            >
              <View style={[styles.bgSwatchImg, { backgroundColor: Colors.card, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: Colors.border, borderStyle: "dashed" }]}>
                <Feather name="image" size={18} color={Colors.textSecondary} />
              </View>
              <Text style={styles.bgSwatchLabel}>Custom</Text>
            </TouchableOpacity>
          </View>
          {backgroundId !== "none" && (
            <TouchableOpacity onPress={() => { tap(); clearBackground(); }} style={styles.clearBgBtn}>
              <Feather name="x" size={13} color={Colors.textSecondary} />
              <Text style={styles.clearBgText}>Remove background</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* ── Cards & Accounts ── */}
        <View style={styles.section}>
          <SectionHeader emoji="💳" label={t("cardsAccounts")} />
          <Text style={styles.tapHint}>{t("tapToSwitch")}</Text>

          {/* All cards button */}
          <TouchableOpacity
            style={[styles.cardChip, activeCardId === null && styles.cardChipActive]}
            onPress={() => { tap(); setActiveCardId(null); }}>
            <View style={[styles.cardChipDot, { backgroundColor: Colors.primary }]}>
              <Feather name="layers" size={13} color={Colors.background} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardChipName, activeCardId === null && { color: Colors.primary }]}>{t("combined")}</Text>
              <Text style={styles.cardChipSub}>{t("combinedSub")}</Text>
            </View>
            {activeCardId === null && <View style={styles.activeBadge}><Feather name="check" size={12} color={Colors.background} /></View>}
          </TouchableOpacity>

          {(cards as any[]).map((card: any) => {
            const isActive = activeCardId === card.id;
            const spent = parseFloat(card.currentSpending ?? "0");
            const limit = card.type === "credit" ? parseFloat(card.creditLimit ?? "0") : parseFloat(card.income ?? "0");
            return (
              <TouchableOpacity key={card.id}
                style={[styles.cardChip, isActive && styles.cardChipActive]}
                onPress={() => { tap(); setActiveCardId(isActive ? null : card.id); }}>
                <View style={[styles.cardChipDot, { backgroundColor: card.color ?? Colors.primary }]}>
                  <Text style={{ fontSize: 14 }}>{card.emoji}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.cardChipName, isActive && { color: Colors.primary }]}>{card.nickname}</Text>
                  <Text style={styles.cardChipSub}>{card.bank} · {card.type} {card.last4 ? `·${card.last4}` : ""}</Text>
                  {limit > 0 && (
                    <View style={{ marginTop: 5 }}>
                      <View style={styles.cardMiniTrack}>
                        <View style={[styles.cardMiniFill, { width: `${Math.min(100, (spent / limit) * 100)}%` as any, backgroundColor: card.color ?? Colors.primary }]} />
                      </View>
                      <Text style={styles.cardMiniLabel}>{formatCurrency(spent)} {t("spending")} / {formatCurrency(limit)} {t("limit")}</Text>
                    </View>
                  )}
                </View>
                {isActive
                  ? <View style={[styles.activeBadge, { backgroundColor: Colors.primary }]}><Feather name="check" size={12} color={Colors.background} /></View>
                  : <View style={[styles.activeBadge, { backgroundColor: "transparent", borderWidth: 1, borderColor: Colors.border }]} />
                }
              </TouchableOpacity>
            );
          })}

          <HubRow icon="plus-circle" iconColor={Colors.primary} label={t("addCard")} onPress={() => { router.push("/add-card"); }} />
          <TouchableOpacity onPress={() => { tap(); router.push("/cards"); }} style={styles.viewAllBtn}>
            <Text style={styles.viewAllText}>View all cards & compare →</Text>
          </TouchableOpacity>
        </View>

        {/* ── Quick Actions ── */}
        <View style={styles.section}>
          <SectionHeader emoji="⚡" label={t("quickActions")} />
          <View style={styles.quickGrid}>
            {[
              { icon: "plus-circle", color: Colors.primary, label: t("addExpense"), route: "/add-transaction" },
              { icon: "camera", color: Colors.accent, label: t("scanReceipt"), route: "/receipt-scanner" },
              { icon: "target", color: Colors.gold, label: t("viewGoals"), route: "/(tabs)/goals" },
              { icon: "zap", color: "#38BDF8", label: "What if?", route: "/what-if" },
              { icon: "award", color: Colors.purple, label: "Achievements", route: "/achievements" },
              { icon: "tag", color: "#E879F9", label: "Find Deals", route: "/discounts" },
            ].map(a => (
              <TouchableOpacity key={a.label} style={styles.quickItem}
                onPress={() => { tap(); router.push(a.route as any); }}>
                <View style={[styles.quickItemIcon, { backgroundColor: `${a.color}20` }]}>
                  <Feather name={a.icon as any} size={20} color={a.color} />
                </View>
                <Text style={styles.quickItemLabel}>{a.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* ── Goals ── */}
        <View style={styles.section}>
          <SectionHeader emoji="🎯" label={t("goalsManage")} />
          {(goals as any[]).length === 0
            ? <Text style={styles.emptyLabel}>{t("noGoals")}</Text>
            : (goals as any[]).slice(0, 3).map((g: any) => {
              const pct = Math.min(1, g.currentAmount / Math.max(g.targetAmount, 1));
              return (
                <TouchableOpacity key={g.id} style={styles.goalRow} onPress={() => { tap(); router.push("/(tabs)/goals"); }}>
                  <Text style={{ fontSize: 22 }}>{g.emoji}</Text>
                  <View style={{ flex: 1, gap: 5 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                      <Text style={styles.goalTitle}>{g.title}</Text>
                      <Text style={[styles.goalPct, { color: Colors.primary }]}>{Math.round(pct * 100)}%</Text>
                    </View>
                    <View style={styles.goalTrack}>
                      <View style={[styles.goalFill, { width: `${pct * 100}%` as any, backgroundColor: g.color ?? Colors.primary }]} />
                    </View>
                    <Text style={styles.goalSub}>{formatCurrency(g.currentAmount)} of {formatCurrency(g.targetAmount)}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          <HubRow icon="plus-circle" iconColor={Colors.primary} label={t("createGoal")} onPress={() => router.push("/(tabs)/goals")} />
        </View>

        {/* ── Account ── */}
        <View style={styles.section}>
          <SectionHeader emoji="👤" label={t("myAccount")} />
          <HubRow icon="user" iconColor={Colors.primary} label={t("viewProfile")} sublabel={displayName} onPress={() => router.push("/onboarding")} />
          <HubRow icon="dollar-sign" iconColor={Colors.gold} label={t("editIncome")} sublabel={totalIncome > 0 ? formatCurrency(totalIncome) + "/mo" : "Not set"} onPress={() => router.push("/onboarding")} />
          <HubRow icon="bar-chart-2" iconColor="#60A5FA" label={t("editPreferences")} sublabel="Budget, currency, AI style" onPress={() => router.push("/budget")} />
        </View>

        {/* ── Notifications ── */}
        <View style={styles.section}>
          <SectionHeader emoji="🔔" label={t("alerts")} />
          <HubRow icon="alert-circle" iconColor={Colors.red} label={t("budgetAlerts")} sublabel={t("budgetAlertsSub")}
            right={<Switch value={budgetAlerts} onValueChange={v => { tap(); setBudgetAlerts(v); }} trackColor={{ false: Colors.border, true: Colors.primary }} thumbColor="#fff" />} />
          <HubRow icon="repeat" iconColor={Colors.accent} label={t("subscriptionAlerts")} sublabel={t("subscriptionAlertsSub")}
            right={<Switch value={subAlerts} onValueChange={v => { tap(); setSubAlerts(v); }} trackColor={{ false: Colors.border, true: Colors.primary }} thumbColor="#fff" />} />
          <HubRow icon="shopping-bag" iconColor={Colors.purple} label={t("impulseAlerts")} sublabel={t("impulseAlertsSub")}
            right={<Switch value={impulseAlerts} onValueChange={v => { tap(); setImpulseAlerts(v); }} trackColor={{ false: Colors.border, true: Colors.primary }} thumbColor="#fff" />} />
          <HubRow icon="mail" iconColor="#38BDF8" label={t("weeklyReport")} sublabel={t("weeklyReportSub")}
            right={<Switch value={weeklyReport} onValueChange={v => { tap(); setWeeklyReport(v); }} trackColor={{ false: Colors.border, true: Colors.primary }} thumbColor="#fff" />} />
        </View>

        {/* ── Reset Spending ── */}
        <View style={styles.section}>
          <SectionHeader emoji="🔄" label={t("resetSpending")} />
          <HubRow icon="calendar" iconColor={Colors.gold} label={t("resetMonth")} sublabel={t("resetMonthSub")}
            onPress={() => { tap("medium"); setResetModal("month"); }} />
          {activeCardId && (
            <HubRow icon="credit-card" iconColor={Colors.accent} label={t("resetAllCard")} sublabel={t("resetAllCardSub")}
              onPress={() => { tap("medium"); setResetModal("card"); }} />
          )}
          <HubRow icon="trash-2" iconColor={Colors.red} label={t("resetAll")} sublabel={t("resetAllSub")}
            onPress={() => { tap("medium"); setResetModal("all"); }} destructive />
        </View>

        {/* ── Security ── */}
        <View style={styles.section}>
          <SectionHeader emoji="🔒" label={t("security")} />
          <HubRow icon="log-out" iconColor={Colors.red} label={t("logout")} sublabel={t("logoutSub")} destructive
            onPress={() => {
              tap("medium");
              if (Platform.OS === "web") {
                if (confirm("Sign out of SmartMoney?")) logout();
              } else {
                Alert.alert("Sign out", "Are you sure you want to sign out?", [
                  { text: "Cancel", style: "cancel" },
                  { text: "Sign out", style: "destructive", onPress: logout },
                ]);
              }
            }} />
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Reset confirmation modals */}
      <ConfirmModal
        visible={resetModal === "month"}
        title={t("resetConfirmTitle")}
        body={t("resetConfirmMonth")}
        confirmLabel={t("confirm")}
        loading={resetting}
        onConfirm={() => handleReset("month")}
        onCancel={() => setResetModal(null)}
      />
      <ConfirmModal
        visible={resetModal === "all"}
        title={t("resetConfirmTitle")}
        body={t("resetConfirmAll")}
        confirmLabel={t("confirm")}
        loading={resetting}
        onConfirm={() => handleReset("all")}
        onCancel={() => setResetModal(null)}
      />
      <ConfirmModal
        visible={resetModal === "card"}
        title={t("resetConfirmTitle")}
        body={`This will delete all expenses assigned to this card. This action cannot be undone.`}
        confirmLabel={t("confirm")}
        loading={resetting}
        onConfirm={() => handleReset("card")}
        onCancel={() => setResetModal(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingVertical: 14, gap: 12, borderBottomWidth: 1, borderBottomColor: Colors.border },
  closeBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: Colors.card, alignItems: "center", justifyContent: "center" },
  hubTitle: { fontFamily: "Inter_700Bold", fontSize: 20, color: Colors.text },
  hubSub: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textMuted },
  miniAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: `${Colors.primary}25`, alignItems: "center", justifyContent: "center" },
  miniAvatarText: { fontFamily: "Inter_700Bold", fontSize: 16, color: Colors.primary },

  content: { paddingHorizontal: 20, paddingTop: 16 },

  profileCard: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: Colors.card, borderRadius: 18, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: Colors.border },
  avatarBig: { width: 56, height: 56, borderRadius: 28, backgroundColor: `${Colors.primary}25`, alignItems: "center", justifyContent: "center" },
  avatarBigText: { fontFamily: "Inter_700Bold", fontSize: 24, color: Colors.primary },
  profileName: { fontFamily: "Inter_700Bold", fontSize: 17, color: Colors.text, marginBottom: 2 },
  profileEmail: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textMuted },
  editBtn: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, backgroundColor: `${Colors.primary}15`, borderWidth: 1, borderColor: `${Colors.primary}30` },
  editBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 12, color: Colors.primary },

  statsRow: { flexDirection: "row", backgroundColor: Colors.card, borderRadius: 16, marginBottom: 14, borderWidth: 1, borderColor: Colors.border, overflow: "hidden" },
  statBox: { flex: 1, alignItems: "center", paddingVertical: 14 },
  statVal: { fontFamily: "Inter_700Bold", fontSize: 17, color: Colors.text, marginBottom: 3 },
  statLbl: { fontFamily: "Inter_400Regular", fontSize: 10, color: Colors.textMuted, textAlign: "center" },

  section: { backgroundColor: Colors.card, borderRadius: 18, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: Colors.border, gap: 2 },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 },
  sectionTitle: { fontFamily: "Inter_700Bold", fontSize: 15, color: Colors.text },
  sectionSub: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.textMuted },

  hubRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: Colors.border },
  hubRowIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  hubRowLabel: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.text },
  hubRowSublabel: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textMuted, marginTop: 1 },

  langRow: { flexDirection: "row", gap: 10 },
  langChip: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: Colors.background, borderRadius: 14, padding: 14, borderWidth: 1.5, borderColor: "transparent" },
  langChipActive: { borderColor: Colors.primary, backgroundColor: `${Colors.primary}10` },
  langText: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.textSecondary, flex: 1 },

  tapHint: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textMuted, marginBottom: 10 },
  cardChip: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.border },
  cardChipActive: { },
  cardChipDot: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  cardChipName: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.text, marginBottom: 2 },
  cardChipSub: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.textMuted },
  cardMiniTrack: { height: 3, backgroundColor: Colors.border, borderRadius: 2, overflow: "hidden" },
  cardMiniFill: { height: 3, borderRadius: 2 },
  cardMiniLabel: { fontFamily: "Inter_400Regular", fontSize: 10, color: Colors.textMuted, marginTop: 3 },
  activeBadge: { width: 22, height: 22, borderRadius: 11, backgroundColor: Colors.primary, alignItems: "center", justifyContent: "center" },
  viewAllBtn: { paddingTop: 12 },
  viewAllText: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.primary },

  quickGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  quickItem: { width: "30%", alignItems: "center", gap: 6, backgroundColor: Colors.background, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: Colors.border },
  quickItemIcon: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  quickItemLabel: { fontFamily: "Inter_500Medium", fontSize: 11, color: Colors.textSecondary, textAlign: "center" },

  emptyLabel: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textMuted, textAlign: "center", paddingVertical: 8 },
  goalRow: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.border },
  goalTitle: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.text },
  goalPct: { fontFamily: "Inter_700Bold", fontSize: 12 },
  goalTrack: { height: 5, backgroundColor: Colors.border, borderRadius: 3, overflow: "hidden" },
  goalFill: { height: 5, borderRadius: 3 },
  goalSub: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.textMuted },

  bgGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 4 },
  bgSwatch: { alignItems: "center", gap: 5, width: "22%", position: "relative" },
  bgSwatchActive: {},
  bgSwatchImg: { width: "100%", aspectRatio: 0.56, borderRadius: 10, overflow: "hidden" },
  bgSwatchLabel: { fontFamily: "Inter_400Regular", fontSize: 10, color: Colors.textSecondary, textAlign: "center" },
  bgCheckBadge: { position: "absolute", top: 5, right: 2, width: 18, height: 18, borderRadius: 9, backgroundColor: Colors.primary, alignItems: "center", justifyContent: "center" },
  clearBgBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingTop: 12 },
  clearBgText: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary },

  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", alignItems: "center", justifyContent: "center", paddingHorizontal: 30 },
  confirmBox: { backgroundColor: Colors.card, borderRadius: 24, padding: 28, width: "100%", borderWidth: 1, borderColor: Colors.border },
  confirmTitle: { fontFamily: "Inter_700Bold", fontSize: 20, color: Colors.text, textAlign: "center", marginBottom: 10 },
  confirmBody: { fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.textSecondary, textAlign: "center", lineHeight: 22, marginBottom: 24 },
  confirmBtns: { flexDirection: "row", gap: 12 },
  confirmCancel: { flex: 1, paddingVertical: 14, borderRadius: 14, backgroundColor: Colors.background, alignItems: "center", borderWidth: 1, borderColor: Colors.border },
  confirmCancelText: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.text },
  confirmDestruct: { flex: 1, paddingVertical: 14, borderRadius: 14, backgroundColor: Colors.red, alignItems: "center" },
  confirmDestructText: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: "#fff" },
});
