import React from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { Feather, Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useAuth } from "@/lib/auth";
import { useFinance } from "@/context/FinanceContext";
import Colors from "@/constants/colors";

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

function MenuItem({ icon, label, sublabel, onPress, color, rightIcon, badge }: any) {
  return (
    <TouchableOpacity
      style={styles.menuItem}
      onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onPress(); }}
      activeOpacity={0.7}
    >
      <View style={[styles.menuIcon, { backgroundColor: `${color}22` }]}>
        <Feather name={icon} size={18} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.menuLabel}>{label}</Text>
        {sublabel && <Text style={styles.menuSublabel}>{sublabel}</Text>}
      </View>
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
      <Feather name={rightIcon || "chevron-right"} size={18} color={Colors.textMuted} />
    </TouchableOpacity>
  );
}

export default function MoreScreen() {
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const { user, isAuthenticated, login, logout } = useAuth();
  const { transactions, budget, healthScore } = useFinance();

  const currentMonthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
  const monthlySpend = transactions.filter(t => t.type === "expense" && t.date >= currentMonthStart).reduce((a, t) => a + t.amount, 0);

  const initial = (user?.firstName ?? user?.email ?? "U")[0].toUpperCase();

  return (
    <View style={[styles.container, { backgroundColor: Colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 8) }]}>
        <Text style={styles.title}>More</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: tabBarHeight + 24 }}>

        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarWrap}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initial}</Text>
            </View>
            <View style={styles.onlineIndicator} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.userName}>
              {user ? `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || "User" : "Guest"}
            </Text>
            <Text style={styles.userEmail}>{user?.email ?? "Not signed in"}</Text>
          </View>
          {!isAuthenticated && (
            <TouchableOpacity style={styles.signInBtn} onPress={login}>
              <Text style={styles.signInBtnText}>Sign In</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Financial Summary */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{formatCurrency(monthlySpend)}</Text>
            <Text style={styles.statLabel}>Spent</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[
              styles.statValue,
              { color: healthScore >= 70 ? Colors.primary : healthScore >= 40 ? Colors.gold : Colors.red },
            ]}>{healthScore}</Text>
            <Text style={styles.statLabel}>Health Score</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{formatCurrency(budget?.totalIncome ?? 0)}</Text>
            <Text style={styles.statLabel}>Income</Text>
          </View>
        </View>

        {/* Card Wallet */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Card Wallet</Text>
          <View style={styles.menuGroup}>
            <MenuItem
              icon="credit-card"
              label="My Cards"
              sublabel="Track spending per card, payment due dates"
              color={Colors.primary}
              onPress={() => router.push("/cards")}
              badge="NEW"
            />
            <MenuItem
              icon="plus-circle"
              label="Add a Card"
              sublabel="Credit or debit, with auto-reset"
              color="#38BDF8"
              onPress={() => router.push("/add-card")}
            />
          </View>
        </View>

        {/* Smart Tools */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Smart Tools</Text>
          <View style={styles.menuGroup}>
            <MenuItem
              icon="camera"
              label="Receipt Scanner"
              sublabel="Scan a ticket — AI adds it automatically"
              color={Colors.primary}
              onPress={() => router.push("/receipt-scanner")}
              badge="NEW"
            />
            <MenuItem
              icon="credit-card"
              label="Monthly Payments"
              sublabel="Spending limits per category"
              color={Colors.gold}
              onPress={() => router.push("/monthly-payments")}
              badge="NEW"
            />
            <MenuItem
              icon="tag"
              label="Discount Finder"
              sublabel="AI finds deals for your spending"
              color={Colors.purple}
              onPress={() => router.push("/discounts")}
              badge="NEW"
            />
            <MenuItem
              icon="zap"
              label="What if? Simulator"
              sublabel="Test money scenarios & see the impact"
              color="#38BDF8"
              onPress={() => router.push("/what-if")}
              badge="NEW"
            />
            <MenuItem
              icon="award"
              label="Achievements"
              sublabel="Track your milestones & badges"
              color={Colors.gold}
              onPress={() => router.push("/achievements")}
            />
          </View>
        </View>

        {/* Finance Tools */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Finance Tools</Text>
          <View style={styles.menuGroup}>
            <MenuItem
              icon="check-circle"
              label="Purchase Evaluator"
              sublabel="Should you buy it?"
              color={Colors.gold}
              onPress={() => router.push("/purchase-evaluator")}
            />
            <MenuItem
              icon="repeat"
              label="Subscriptions"
              sublabel="Track recurring bills"
              color={Colors.accent}
              onPress={() => router.push("/subscriptions")}
            />
            <MenuItem
              icon="pie-chart"
              label="Budget Planner"
              sublabel="Set monthly limits"
              color="#60A5FA"
              onPress={() => router.push("/budget")}
            />
          </View>
        </View>

        {/* Account */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Account</Text>
          <View style={styles.menuGroup}>
            <MenuItem
              icon="user"
              label="Finance Profile"
              sublabel="Income, preferences, bank"
              color={Colors.primary}
              onPress={() => router.push("/onboarding")}
            />
            <MenuItem
              icon="bell"
              label="Notifications"
              sublabel="Manage your alerts"
              color={Colors.purple}
              onPress={() => router.push("/onboarding")}
            />
            <MenuItem
              icon="map-pin"
              label="Location & Discounts"
              sublabel="Set your region for local deals"
              color={Colors.gold}
              onPress={() => router.push("/discounts")}
            />
          </View>
        </View>

        {/* Invite */}
        <View style={styles.section}>
          <View style={styles.menuGroup}>
            <MenuItem
              icon="users"
              label="Group & Invite"
              sublabel="Share spending, create or join a group"
              color={Colors.primary}
              badge="NEW"
              onPress={() => router.push("/group")}
            />
            <MenuItem
              icon="share-2"
              label="Share SmartMoney"
              sublabel="Invite friends to the app"
              color="#38BDF8"
              onPress={async () => {
                try {
                  const { Share } = await import("react-native");
                  await Share.share({
                    message: "I'm using SmartMoney to track my finances and hit my savings goals 💰 You should try it too!",
                    title: "SmartMoney",
                  });
                } catch {}
              }}
            />
          </View>
        </View>

        {isAuthenticated && (
          <TouchableOpacity
            style={styles.logoutBtn}
            onPress={() => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); logout(); }}
          >
            <Feather name="log-out" size={16} color={Colors.red} />
            <Text style={styles.logoutText}>Sign Out</Text>
          </TouchableOpacity>
        )}

        <Text style={styles.version}>SmartMoney v1.1.0 · AI-Powered</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 12 },
  title: { fontFamily: "Inter_700Bold", fontSize: 28, color: Colors.text },

  profileCard: {
    flexDirection: "row", alignItems: "center", gap: 14,
    marginHorizontal: 20, backgroundColor: Colors.card, borderRadius: 16,
    padding: 16, borderWidth: 1, borderColor: Colors.border, marginBottom: 16,
  },
  avatarWrap: { position: "relative" },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: Colors.primary, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: "Inter_700Bold", fontSize: 22, color: Colors.background },
  onlineIndicator: { position: "absolute", bottom: 0, right: 0, width: 13, height: 13, borderRadius: 7, backgroundColor: Colors.accent, borderWidth: 2, borderColor: Colors.card },
  userName: { fontFamily: "Inter_700Bold", fontSize: 17, color: Colors.text },
  userEmail: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary, marginTop: 2 },
  signInBtn: { backgroundColor: Colors.primary, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
  signInBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.background },

  statsRow: { flexDirection: "row", paddingHorizontal: 20, gap: 10, marginBottom: 20 },
  statCard: { flex: 1, backgroundColor: Colors.card, borderRadius: 14, padding: 14, alignItems: "center", borderWidth: 1, borderColor: Colors.border },
  statValue: { fontFamily: "Inter_700Bold", fontSize: 16, color: Colors.text, marginBottom: 4 },
  statLabel: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.textSecondary },

  section: { paddingHorizontal: 20, marginBottom: 20 },
  sectionLabel: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.textSecondary, marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.5 },
  menuGroup: { backgroundColor: Colors.card, borderRadius: 16, borderWidth: 1, borderColor: Colors.border, overflow: "hidden" },
  menuItem: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: Colors.border },
  menuIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  menuLabel: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.text },
  menuSublabel: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textSecondary, marginTop: 1 },
  badge: { backgroundColor: Colors.primary, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2, marginRight: 4 },
  badgeText: { fontFamily: "Inter_700Bold", fontSize: 10, color: Colors.background },

  logoutBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginHorizontal: 20, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: `${Colors.red}40`, marginBottom: 16 },
  logoutText: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.red },
  version: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textMuted, textAlign: "center", marginBottom: 20 },
});
