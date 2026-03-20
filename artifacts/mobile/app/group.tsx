import React, { useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert, ActivityIndicator, Platform, Share,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import Colors from "@/constants/colors";

function tap() {
  if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}

function formatCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

const CATEGORY_ICONS: Record<string, string> = {
  Food: "coffee", Groceries: "shopping-cart", Transport: "navigation",
  Gas: "droplet", Shopping: "shopping-bag", Entertainment: "play",
  Subscriptions: "repeat", Health: "heart", Education: "book",
  Travel: "map", Bills: "file-text", Rent: "home", Other: "more-horizontal",
};

export default function GroupScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"feed" | "members">("feed");
  const [createMode, setCreateMode] = useState(false);
  const [joinMode, setJoinMode] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [busy, setBusy] = useState(false);

  const { data: group, isLoading } = useQuery({
    queryKey: ["group"],
    queryFn: () => api.groups.mine(token),
    enabled: !!token,
  });

  const { data: feed = [], isLoading: feedLoading } = useQuery({
    queryKey: ["group-feed"],
    queryFn: () => api.groups.feed(token),
    enabled: !!token && !!group,
  });

  const qclient = qc;

  async function handleCreate() {
    if (!groupName.trim()) return;
    setBusy(true);
    try {
      await api.groups.create({ name: groupName.trim(), emoji: "💰" }, token);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      qclient.invalidateQueries({ queryKey: ["group"] });
      qclient.invalidateQueries({ queryKey: ["group-feed"] });
      setCreateMode(false);
      setGroupName("");
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "Could not create group");
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin() {
    if (!joinCode.trim()) return;
    setBusy(true);
    try {
      await api.groups.join(joinCode.trim(), token);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      qclient.invalidateQueries({ queryKey: ["group"] });
      qclient.invalidateQueries({ queryKey: ["group-feed"] });
      setJoinMode(false);
      setJoinCode("");
    } catch (e: any) {
      Alert.alert("Invalid Code", e?.message ?? "No group found with that code. Check and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLeave() {
    Alert.alert(
      group?.myRole === "owner" ? "Delete Group" : "Leave Group",
      group?.myRole === "owner"
        ? "This will permanently delete the group and remove all members."
        : "You will no longer see shared spending from this group.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: group?.myRole === "owner" ? "Delete" : "Leave",
          style: "destructive",
          onPress: async () => {
            try {
              await api.groups.leave(token);
              qclient.invalidateQueries({ queryKey: ["group"] });
              qclient.invalidateQueries({ queryKey: ["group-feed"] });
            } catch {
              Alert.alert("Error", "Failed to leave group");
            }
          },
        },
      ]
    );
  }

  async function handleShareCode() {
    tap();
    if (!group?.inviteCode) return;
    try {
      await Share.share({
        message: `Join my SmartMoney group "${group.name}"! Use invite code: ${group.inviteCode}\n\nOpen SmartMoney → More → Group & Invite → Join Group`,
        title: "SmartMoney Group Invite",
      });
    } catch {}
  }

  async function copyCode() {
    tap();
    if (!group?.inviteCode) return;
    try {
      if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(group.inviteCode);
        Alert.alert("Copied!", `Invite code ${group.inviteCode} copied to clipboard`);
        return;
      }

      await Share.share({
        message: group.inviteCode,
        title: "SmartMoney Invite Code",
      });
    } catch {
      Alert.alert("Invite Code", group.inviteCode);
    }
  }

  if (isLoading) {
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator color={Colors.primary} size="large" />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: Colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 8) }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Group & Invite</Text>
        {group && (
          <TouchableOpacity style={styles.leaveBtn} onPress={handleLeave}>
            <Feather name="log-out" size={16} color={Colors.red} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {!group ? (
          <NoGroupView
            createMode={createMode} joinMode={joinMode}
            groupName={groupName} joinCode={joinCode}
            busy={busy}
            onCreateMode={() => { setCreateMode(true); setJoinMode(false); }}
            onJoinMode={() => { setJoinMode(true); setCreateMode(false); }}
            onGroupName={setGroupName}
            onJoinCode={setJoinCode}
            onCreate={handleCreate}
            onJoin={handleJoin}
          />
        ) : (
          <GroupView
            group={group}
            feed={feed}
            feedLoading={feedLoading}
            tab={tab}
            setTab={setTab}
            onShareCode={handleShareCode}
            onCopyCode={copyCode}
          />
        )}
      </ScrollView>
    </View>
  );
}

function NoGroupView({
  createMode, joinMode, groupName, joinCode, busy,
  onCreateMode, onJoinMode, onGroupName, onJoinCode, onCreate, onJoin
}: any) {
  return (
    <View style={{ padding: 20 }}>
      <View style={styles.emptyHero}>
        <Text style={{ fontSize: 64, marginBottom: 16 }}>👥</Text>
        <Text style={styles.emptyTitle}>Share & Track Together</Text>
        <Text style={styles.emptySubtitle}>
          Create or join a group to share spending with friends, family, or your partner. See everyone's transactions in a shared feed.
        </Text>
      </View>

      <View style={styles.featureRow}>
        {[
          { icon: "eye", label: "See shared spending" },
          { icon: "plus-circle", label: "Add group transactions" },
          { icon: "bar-chart-2", label: "Group insights coming" },
        ].map(f => (
          <View key={f.label} style={styles.featureCard}>
            <Feather name={f.icon as any} size={20} color={Colors.primary} />
            <Text style={styles.featureLabel}>{f.label}</Text>
          </View>
        ))}
      </View>

      {!createMode && !joinMode && (
        <View style={styles.actionBtns}>
          <TouchableOpacity style={styles.createBtn} onPress={onCreateMode}>
            <Feather name="plus" size={18} color={Colors.background} />
            <Text style={styles.createBtnText}>Create Group</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.joinBtn} onPress={onJoinMode}>
            <Feather name="link" size={18} color={Colors.primary} />
            <Text style={styles.joinBtnText}>Join with Code</Text>
          </TouchableOpacity>
        </View>
      )}

      {createMode && (
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>Name your group</Text>
          <TextInput
            style={styles.input}
            value={groupName}
            onChangeText={onGroupName}
            placeholder="e.g. Family Budget, Couple Goals..."
            placeholderTextColor={Colors.textMuted}
            autoFocus
          />
          <View style={styles.formBtns}>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => onCreateMode(false)}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.createBtn, { flex: 1 }]} onPress={onCreate} disabled={busy}>
              {busy ? <ActivityIndicator size="small" color={Colors.background} /> : <Text style={styles.createBtnText}>Create</Text>}
            </TouchableOpacity>
          </View>
        </View>
      )}

      {joinMode && (
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>Enter invite code</Text>
          <TextInput
            style={[styles.input, { letterSpacing: 4, fontSize: 20, textAlign: "center", fontFamily: "Inter_700Bold" }]}
            value={joinCode}
            onChangeText={v => onJoinCode(v.toUpperCase())}
            placeholder="ABC123"
            placeholderTextColor={Colors.textMuted}
            autoCapitalize="characters"
            maxLength={6}
            autoFocus
          />
          <View style={styles.formBtns}>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => onJoinMode(false)}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.createBtn, { flex: 1 }]} onPress={onJoin} disabled={busy}>
              {busy ? <ActivityIndicator size="small" color={Colors.background} /> : <Text style={styles.createBtnText}>Join Group</Text>}
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

function GroupView({ group, feed, feedLoading, tab, setTab, onShareCode, onCopyCode }: any) {
  return (
    <View>
      <View style={styles.groupCard}>
        <View style={styles.groupCardTop}>
          <Text style={{ fontSize: 36 }}>{group.emoji ?? "👥"}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.groupName}>{group.name}</Text>
            <Text style={styles.groupMeta}>{group.members?.length ?? 1} member{(group.members?.length ?? 1) !== 1 ? "s" : ""}</Text>
          </View>
        </View>

        <View style={styles.codeRow}>
          <View style={styles.codeBox}>
            <Text style={styles.codeLabel}>INVITE CODE</Text>
            <Text style={styles.codeValue}>{group.inviteCode}</Text>
          </View>
          <TouchableOpacity style={styles.codeBtn} onPress={onCopyCode}>
            <Feather name="copy" size={16} color={Colors.primary} />
            <Text style={styles.codeBtnText}>Copy</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.codeBtn, { backgroundColor: Colors.primary }]} onPress={onShareCode}>
            <Feather name="share-2" size={16} color={Colors.background} />
            <Text style={[styles.codeBtnText, { color: Colors.background }]}>Share</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.tabRow}>
        {(["feed", "members"] as const).map(t => (
          <TouchableOpacity key={t} style={[styles.tab, tab === t && styles.tabActive]} onPress={() => { tap(); setTab(t); }}>
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t === "feed" ? "💳 Shared Feed" : "👤 Members"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === "feed" && (
        <View style={{ paddingHorizontal: 20 }}>
          {feedLoading ? (
            <ActivityIndicator color={Colors.primary} style={{ marginTop: 40 }} />
          ) : feed.length === 0 ? (
            <View style={styles.emptyFeed}>
              <Text style={{ fontSize: 40, marginBottom: 12 }}>💸</Text>
              <Text style={styles.emptyFeedTitle}>No shared transactions yet</Text>
              <Text style={styles.emptyFeedSub}>When you add a transaction, toggle "Share with group" to show it here</Text>
            </View>
          ) : (
            feed.map((t: any) => (
              <View key={t.id} style={[styles.feedItem, t.isOwn && styles.feedItemOwn]}>
                <View style={[styles.feedAvatar, { backgroundColor: t.memberColor + "30" }]}>
                  <Text style={{ fontSize: 12, fontFamily: "Inter_700Bold", color: t.memberColor }}>
                    {(t.memberName ?? "?")[0].toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Text style={styles.feedMerchant}>{t.merchant}</Text>
                    {t.isOwn && <View style={styles.youBadge}><Text style={styles.youBadgeText}>You</Text></View>}
                  </View>
                  <Text style={styles.feedMeta}>{t.memberName} · {formatDate(t.date)}</Text>
                  <Text style={styles.feedCategory}>{t.category}</Text>
                </View>
                <Text style={[styles.feedAmount, { color: t.type === "income" ? Colors.primary : Colors.red }]}>
                  {t.type === "income" ? "+" : "-"}{formatCurrency(Math.abs(parseFloat(t.amount)))}
                </Text>
              </View>
            ))
          )}
        </View>
      )}

      {tab === "members" && (
        <View style={{ paddingHorizontal: 20 }}>
          {(group.members ?? []).map((m: any) => (
            <View key={m.id} style={styles.memberRow}>
              <View style={[styles.memberAvatar, { backgroundColor: m.avatarColor }]}>
                <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: Colors.background }}>
                  {(m.displayName ?? "?")[0].toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.memberName}>{m.displayName ?? "Member"}</Text>
                <Text style={styles.memberMeta}>Joined {new Date(m.joinedAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })}</Text>
              </View>
              {m.role === "owner" && (
                <View style={styles.ownerBadge}><Text style={styles.ownerBadgeText}>Owner</Text></View>
              )}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: "row", alignItems: "center", paddingHorizontal: 20,
    paddingBottom: 16, gap: 12,
  },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.card, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, fontFamily: "Inter_700Bold", fontSize: 22, color: Colors.text },
  leaveBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: `${Colors.red}20`, alignItems: "center", justifyContent: "center" },

  emptyHero: { alignItems: "center", paddingVertical: 32 },
  emptyTitle: { fontFamily: "Inter_700Bold", fontSize: 24, color: Colors.text, marginBottom: 10, textAlign: "center" },
  emptySubtitle: { fontFamily: "Inter_400Regular", fontSize: 15, color: Colors.textSecondary, textAlign: "center", lineHeight: 22 },

  featureRow: { flexDirection: "row", gap: 10, marginBottom: 28 },
  featureCard: { flex: 1, backgroundColor: Colors.card, borderRadius: 14, padding: 14, alignItems: "center", gap: 8, borderWidth: 1, borderColor: Colors.border },
  featureLabel: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.textSecondary, textAlign: "center" },

  actionBtns: { gap: 12 },
  createBtn: { backgroundColor: Colors.primary, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16 },
  createBtnText: { fontFamily: "Inter_700Bold", fontSize: 16, color: Colors.background },
  joinBtn: { backgroundColor: Colors.card, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16, borderWidth: 1, borderColor: Colors.primary },
  joinBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 16, color: Colors.primary },

  formCard: { backgroundColor: Colors.card, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: Colors.border, gap: 14 },
  formTitle: { fontFamily: "Inter_700Bold", fontSize: 18, color: Colors.text },
  input: { backgroundColor: Colors.background, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14, fontFamily: "Inter_400Regular", fontSize: 16, color: Colors.text, borderWidth: 1, borderColor: Colors.border },
  formBtns: { flexDirection: "row", gap: 10 },
  cancelBtn: { flex: 1, backgroundColor: Colors.background, borderRadius: 12, alignItems: "center", justifyContent: "center", paddingVertical: 14, borderWidth: 1, borderColor: Colors.border },
  cancelBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.textSecondary },

  groupCard: { margin: 20, backgroundColor: Colors.card, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: Colors.border, gap: 16 },
  groupCardTop: { flexDirection: "row", alignItems: "center", gap: 14 },
  groupName: { fontFamily: "Inter_700Bold", fontSize: 22, color: Colors.text },
  groupMeta: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary, marginTop: 2 },

  codeRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  codeBox: { flex: 1, backgroundColor: Colors.background, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: `${Colors.primary}40` },
  codeLabel: { fontFamily: "Inter_400Regular", fontSize: 10, color: Colors.textMuted, letterSpacing: 1, marginBottom: 2 },
  codeValue: { fontFamily: "Inter_700Bold", fontSize: 20, color: Colors.primary, letterSpacing: 4 },
  codeBtn: { backgroundColor: Colors.card, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, alignItems: "center", flexDirection: "row", gap: 6, borderWidth: 1, borderColor: Colors.border },
  codeBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: Colors.primary },

  tabRow: { flexDirection: "row", marginHorizontal: 20, backgroundColor: Colors.card, borderRadius: 14, padding: 4, marginBottom: 16 },
  tab: { flex: 1, paddingVertical: 10, alignItems: "center", borderRadius: 10 },
  tabActive: { backgroundColor: Colors.background },
  tabText: { fontFamily: "Inter_500Medium", fontSize: 14, color: Colors.textSecondary },
  tabTextActive: { color: Colors.text, fontFamily: "Inter_700Bold" },

  emptyFeed: { alignItems: "center", paddingVertical: 40 },
  emptyFeedTitle: { fontFamily: "Inter_700Bold", fontSize: 18, color: Colors.text, marginBottom: 8 },
  emptyFeedSub: { fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.textSecondary, textAlign: "center", lineHeight: 20 },

  feedItem: {
    backgroundColor: Colors.card, borderRadius: 16, padding: 14, marginBottom: 10,
    flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: Colors.border,
  },
  feedItemOwn: { borderColor: `${Colors.primary}40` },
  feedAvatar: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  feedMerchant: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.text },
  feedMeta: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  feedCategory: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.textMuted, marginTop: 1 },
  feedAmount: { fontFamily: "Inter_700Bold", fontSize: 15 },
  youBadge: { backgroundColor: `${Colors.primary}20`, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  youBadgeText: { fontFamily: "Inter_600SemiBold", fontSize: 10, color: Colors.primary },

  memberRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.border },
  memberAvatar: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  memberName: { fontFamily: "Inter_600SemiBold", fontSize: 16, color: Colors.text },
  memberMeta: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  ownerBadge: { backgroundColor: `${Colors.gold}20`, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  ownerBadgeText: { fontFamily: "Inter_600SemiBold", fontSize: 11, color: Colors.gold },
});
