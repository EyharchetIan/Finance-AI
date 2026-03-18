import React, { useState, useRef, useEffect } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, Image,
  ActivityIndicator, Alert, Platform, ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather, Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import Colors from "@/constants/colors";

const CATEGORY_EMOJIS: Record<string, string> = {
  food: "🍔", groceries: "🛒", transport: "🚗",
  entertainment: "🎬", health: "❤️", shopping: "🛍️",
  utilities: "💡", other: "💳",
};

export default function ReceiptScannerScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const qc = useQueryClient();

  const [photo, setPhoto] = useState<{ uri: string; base64: string; mimeType: string } | null>(null);
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function pickFromCamera() {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") { Alert.alert("Camera permission needed"); return; }
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], base64: true, quality: 0.8, allowsEditing: true, aspect: [3, 4] });
    if (!r.canceled && r.assets[0]) {
      const a = r.assets[0];
      setPhoto({ uri: a.uri, base64: a.base64!, mimeType: a.mimeType ?? "image/jpeg" });
      setResult(null);
      setSaved(false);
    }
  }

  async function pickFromLibrary() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") { Alert.alert("Photo library permission needed"); return; }
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], base64: true, quality: 0.8, allowsEditing: true, aspect: [3, 4] });
    if (!r.canceled && r.assets[0]) {
      const a = r.assets[0];
      setPhoto({ uri: a.uri, base64: a.base64!, mimeType: a.mimeType ?? "image/jpeg" });
      setResult(null);
      setSaved(false);
    }
  }

  async function scanReceipt() {
    if (!photo) return;
    setScanning(true);
    setResult(null);
    try {
      const res = await api.ai.scanReceipt({ image: photo.base64, mimeType: photo.mimeType }, token);
      setResult(res);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      Alert.alert("Scan failed", "Could not read the receipt. Try a clearer photo.");
    } finally {
      setScanning(false);
    }
  }

  async function addToTransactions() {
    if (!result) return;
    setSaving(true);
    try {
      await api.transactions.create({
        merchant: result.merchant,
        amount: result.amount,
        category: result.category,
        date: result.date,
        type: "expense",
        note: `Scanned receipt. Items: ${result.items?.join(", ") || ""}`,
      }, token);
      await qc.invalidateQueries({ queryKey: ["transactions"] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSaved(true);
    } catch {
      Alert.alert("Error", "Failed to add transaction.");
    } finally {
      setSaving(false);
    }
  }

  const emoji = result ? (CATEGORY_EMOJIS[result.category] || "🧾") : "";

  return (
    <View style={[styles.container, { backgroundColor: Colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 10) }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="x" size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Receipt Scanner</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 30 }]}>
        {/* Photo area */}
        {photo ? (
          <View style={styles.photoWrap}>
            <Image source={{ uri: photo.uri }} style={styles.photo} resizeMode="contain" />
            <TouchableOpacity style={styles.changePhotoBtn} onPress={() => { setPhoto(null); setResult(null); setSaved(false); }}>
              <Feather name="refresh-cw" size={14} color={Colors.text} />
              <Text style={styles.changePhotoText}>Use different photo</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.uploadArea}>
            <View style={styles.uploadIcon}>
              <Ionicons name="receipt-outline" size={48} color={Colors.primary} />
            </View>
            <Text style={styles.uploadTitle}>Scan a receipt</Text>
            <Text style={styles.uploadSub}>Take or upload a photo of any receipt — grocery, restaurant, pharmacy, and more. AI will read it automatically.</Text>
            <View style={styles.uploadBtns}>
              <TouchableOpacity style={styles.cameraBtn} onPress={pickFromCamera}>
                <Feather name="camera" size={18} color={Colors.background} />
                <Text style={styles.cameraBtnText}>Take photo</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.libraryBtn} onPress={pickFromLibrary}>
                <Feather name="image" size={18} color={Colors.primary} />
                <Text style={styles.libraryBtnText}>Choose photo</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Scan button */}
        {photo && !result && (
          <TouchableOpacity
            style={[styles.scanBtn, scanning && { opacity: 0.7 }]}
            onPress={scanReceipt}
            disabled={scanning}
          >
            {scanning ? (
              <>
                <ActivityIndicator color={Colors.background} />
                <Text style={styles.scanBtnText}>Scanning receipt…</Text>
              </>
            ) : (
              <>
                <Ionicons name="sparkles" size={20} color={Colors.background} />
                <Text style={styles.scanBtnText}>Scan with AI</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {/* AI result */}
        {result && (
          <View style={styles.resultCard}>
            <View style={styles.resultHeader}>
              <Text style={{ fontSize: 36 }}>{emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.resultMerchant}>{result.merchant}</Text>
                <View style={styles.confidenceBadge}>
                  <Ionicons name="checkmark-circle" size={12} color={Colors.primary} />
                  <Text style={styles.confidenceText}>{Math.round(result.confidence * 100)}% confident</Text>
                </View>
              </View>
              <Text style={styles.resultAmount}>${result.amount.toFixed(2)}</Text>
            </View>

            <View style={styles.resultRow}>
              <View style={styles.resultField}>
                <Text style={styles.resultFieldLabel}>Category</Text>
                <Text style={styles.resultFieldValue}>{result.category}</Text>
              </View>
              <View style={styles.resultField}>
                <Text style={styles.resultFieldLabel}>Date</Text>
                <Text style={styles.resultFieldValue}>{result.date}</Text>
              </View>
            </View>

            {result.items && result.items.length > 0 && (
              <View style={styles.itemsBox}>
                <Text style={styles.itemsLabel}>Items detected</Text>
                {result.items.map((item: string, i: number) => (
                  <View key={i} style={styles.itemRow}>
                    <Feather name="check" size={12} color={Colors.primary} />
                    <Text style={styles.itemText}>{item}</Text>
                  </View>
                ))}
              </View>
            )}

            {saved ? (
              <View style={styles.savedBanner}>
                <Ionicons name="checkmark-circle" size={20} color={Colors.primary} />
                <Text style={styles.savedText}>Added to your transactions!</Text>
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.addBtn, saving && { opacity: 0.7 }]}
                onPress={addToTransactions}
                disabled={saving}
              >
                {saving ? <ActivityIndicator color={Colors.background} /> : <Feather name="plus" size={18} color={Colors.background} />}
                <Text style={styles.addBtnText}>{saving ? "Adding…" : "Add to Spending"}</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity style={styles.rescanBtn} onPress={() => { setResult(null); setPhoto(null); setSaved(false); }}>
              <Feather name="refresh-cw" size={15} color={Colors.textSecondary} />
              <Text style={styles.rescanText}>Scan another receipt</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Tips */}
        {!photo && (
          <View style={styles.tips}>
            <Text style={styles.tipsTitle}>Tips for best results</Text>
            {[
              "Place receipt on a flat, well-lit surface",
              "Make sure text is fully visible and in focus",
              "Works with any store, restaurant, or service",
              "Supports paper and digital receipts",
            ].map((tip, i) => (
              <View key={i} style={styles.tip}>
                <View style={styles.tipDot} />
                <Text style={styles.tipText}>{tip}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 16 },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.card, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontFamily: "Inter_700Bold", fontSize: 20, color: Colors.text },

  content: { paddingHorizontal: 20, gap: 20 },

  uploadArea: { backgroundColor: Colors.card, borderRadius: 20, padding: 28, alignItems: "center", gap: 14, borderWidth: 2, borderColor: Colors.border, borderStyle: "dashed" },
  uploadIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: `${Colors.primary}20`, alignItems: "center", justifyContent: "center" },
  uploadTitle: { fontFamily: "Inter_700Bold", fontSize: 20, color: Colors.text },
  uploadSub: { fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.textSecondary, textAlign: "center", lineHeight: 20 },
  uploadBtns: { flexDirection: "row", gap: 10, marginTop: 4 },
  cameraBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: Colors.primary, borderRadius: 12, paddingVertical: 13 },
  cameraBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.background },
  libraryBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: Colors.card, borderRadius: 12, paddingVertical: 13, borderWidth: 1, borderColor: Colors.border },
  libraryBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.primary },

  photoWrap: { gap: 12 },
  photo: { width: "100%", height: 340, borderRadius: 16, backgroundColor: Colors.card },
  changePhotoBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  changePhotoText: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary },

  scanBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: Colors.primary, borderRadius: 16, paddingVertical: 16 },
  scanBtnText: { fontFamily: "Inter_700Bold", fontSize: 16, color: Colors.background },

  resultCard: { backgroundColor: Colors.card, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: Colors.border, gap: 16 },
  resultHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  resultMerchant: { fontFamily: "Inter_700Bold", fontSize: 20, color: Colors.text },
  confidenceBadge: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  confidenceText: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.primary },
  resultAmount: { fontFamily: "Inter_700Bold", fontSize: 26, color: Colors.text },
  resultRow: { flexDirection: "row", gap: 12 },
  resultField: { flex: 1, backgroundColor: Colors.cardDarker, borderRadius: 10, padding: 12 },
  resultFieldLabel: { fontFamily: "Inter_400Regular", fontSize: 11, color: Colors.textSecondary, marginBottom: 4, textTransform: "uppercase" },
  resultFieldValue: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.text, textTransform: "capitalize" },
  itemsBox: { backgroundColor: Colors.cardDarker, borderRadius: 12, padding: 14, gap: 8 },
  itemsLabel: { fontFamily: "Inter_600SemiBold", fontSize: 12, color: Colors.textSecondary, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 4 },
  itemRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  itemText: { fontFamily: "Inter_400Regular", fontSize: 14, color: Colors.text },
  addBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: Colors.primary, borderRadius: 14, paddingVertical: 15 },
  addBtnText: { fontFamily: "Inter_700Bold", fontSize: 16, color: Colors.background },
  savedBanner: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: `${Colors.primary}20`, borderRadius: 12, padding: 14 },
  savedText: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.primary },
  rescanBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  rescanText: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary },

  tips: { backgroundColor: Colors.card, borderRadius: 16, padding: 18, gap: 10, borderWidth: 1, borderColor: Colors.border },
  tipsTitle: { fontFamily: "Inter_600SemiBold", fontSize: 14, color: Colors.text, marginBottom: 4 },
  tip: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  tipDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.primary, marginTop: 6 },
  tipText: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary, flex: 1, lineHeight: 18 },
});
