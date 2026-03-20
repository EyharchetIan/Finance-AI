import React, { useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Platform,
  KeyboardAvoidingView,
  ActivityIndicator,
  Image,
  ScrollView,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather, Ionicons, MaterialIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import * as Haptics from "expo-haptics";
import { streamAiChat, AttachedImage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useFinance } from "@/context/FinanceContext";
import Colors from "@/constants/colors";
import { useTabBarHeight } from "@/hooks/use-tab-bar-height";

interface AttachedFile {
  name: string;
  mimeType: string;
  uri: string;
  size?: number;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  images?: AttachedImage[];
  files?: AttachedFile[];
}

async function readUriAsBase64(uri: string): Promise<string> {
  const response = await fetch(uri);
  const blob = await response.blob();

  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();

    reader.onloadend = () => {
      if (typeof reader.result !== "string") {
        reject(new Error("Failed to read file as base64"));
        return;
      }

      const [, base64 = ""] = reader.result.split(",", 2);
      resolve(base64);
    };

    reader.onerror = () => {
      reject(reader.error ?? new Error("Failed to read file as base64"));
    };

    reader.readAsDataURL(blob);
  });
}

const QUICK_PROMPTS = [
  "How are my finances looking?",
  "Where is my money going?",
  "What subscriptions should I cancel?",
  "How can I save more this month?",
  "What can I cut to reach my goals faster?",
];

function FileChip({ file }: { file: AttachedFile }) {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "file";
  const color = ext === "pdf" ? Colors.red : ext === "csv" ? Colors.primary : Colors.purple;
  return (
    <View style={[styles.fileChip, { borderColor: `${color}50` }]}>
      <Feather name="file-text" size={13} color={color} />
      <Text style={[styles.fileChipText, { color }]} numberOfLines={1}>{file.name}</Text>
    </View>
  );
}

function MessageBubble({ msg }: { msg: Message }) {
  const isUser = msg.role === "user";
  return (
    <View style={[styles.bubbleRow, isUser ? styles.bubbleRowUser : styles.bubbleRowAI]}>
      {!isUser && (
        <View style={styles.aiAvatar}>
          <Ionicons name="sparkles" size={13} color={Colors.primary} />
        </View>
      )}
      <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAI]}>
        {/* Images */}
        {msg.images && msg.images.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
            {msg.images.map((img, i) => (
              <Image key={i} source={{ uri: img.uri }} style={styles.msgImg} />
            ))}
          </ScrollView>
        )}
        {/* Files */}
        {msg.files && msg.files.length > 0 && (
          <View style={{ gap: 4, marginBottom: msg.content ? 8 : 0 }}>
            {msg.files.map((f, i) => <FileChip key={i} file={f} />)}
          </View>
        )}
        {msg.content ? (
          <Text style={[styles.bubbleText, isUser ? styles.bubbleTextUser : styles.bubbleTextAI]}>
            {msg.content}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export default function AIScreen() {
  const insets = useSafeAreaInsets();
  const tabBarHeight = useTabBarHeight();
  const { token } = useAuth();
  const { transactions, goals, budget, monthlySpending, topCategories } = useFinance();

  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content: "Hi! I'm your SmartMoney AI coach. Ask me anything about your finances, send a photo of a receipt, or attach a bank statement — I'll help you make sense of it all.",
    },
  ]);
  const [input, setInput] = useState("");
  const [attachedImages, setAttachedImages] = useState<AttachedImage[]>([]);
  const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const listRef = useRef<FlatList>(null);
  const inputRef = useRef<TextInput>(null);

  const buildContext = useCallback(() => {
    const spend = transactions.filter(t => t.type === "expense").reduce((a, t) => a + t.amount, 0);
    const income = transactions.filter(t => t.type === "income").reduce((a, t) => a + t.amount, 0);
    const goalsList = goals.map((g: any) =>
      `${g.emoji}${g.title} (${Math.round((g.currentAmount / Math.max(g.targetAmount, 1)) * 100)}% done)`
    ).join(", ");
    const cats = topCategories.slice(0, 3).map((c: any) => `${c.category}: $${c.amount.toFixed(0)}`).join(", ");
    return `${transactions.length} transactions. Spending: $${spend.toFixed(0)}, Income: $${income.toFixed(0)}, Net: $${(income - spend).toFixed(0)}. Top categories: ${cats || "none"}. Goals: ${goalsList || "none"}.`;
  }, [transactions, goals, topCategories]);

  const proactiveInsights = React.useMemo(() => {
    const insights: { emoji: string; text: string; action: string; prompt: string; color: string }[] = [];
    const now = new Date();
    const thisMonth = now.getMonth();
    const totalBudget = budget?.totalIncome ?? 0;

    // Spending vs budget
    if (totalBudget > 0) {
      const pct = Math.round((monthlySpending / totalBudget) * 100);
      if (pct >= 80) {
        insights.push({ emoji: "⚠️", color: Colors.red, text: `Used ${pct}% of budget`, action: "How do I cut spending?", prompt: `I've used ${pct}% of my monthly budget. What are the best ways to cut spending for the rest of the month?` });
      }
    }
    // Top category spike
    if (topCategories.length > 0) {
      const top = topCategories[0] as any;
      insights.push({ emoji: "📊", color: Colors.gold, text: `Top spend: ${top.category}`, action: `Analyse ${top.category}`, prompt: `My top spending category is ${top.category} at $${top.amount.toFixed(0)} this month. Is that too much and how can I reduce it?` });
    }
    // Subscriptions
    const subTotal = transactions.filter(t => t.category === "Subscriptions" && new Date(t.date).getMonth() === thisMonth).reduce((s: number, t: any) => s + Number(t.amount), 0);
    if (subTotal > 20) {
      insights.push({ emoji: "💳", color: "#38BDF8", text: `$${subTotal.toFixed(0)}/mo subscriptions`, action: "Should I cancel any?", prompt: `I'm spending $${subTotal.toFixed(0)} per month on subscriptions. Which ones should I consider canceling to save money?` });
    }
    // Goals
    const nearGoal = goals.find((g: any) => g.currentAmount / Math.max(g.targetAmount, 1) >= 0.75 && g.currentAmount < g.targetAmount);
    if (nearGoal) {
      const pct = Math.round((nearGoal.currentAmount / nearGoal.targetAmount) * 100);
      insights.push({ emoji: "🎯", color: Colors.primary, text: `${pct}% to "${nearGoal.title}"`, action: "Help me reach it faster", prompt: `I'm ${pct}% of the way to my "${nearGoal.title}" goal ($${nearGoal.currentAmount} of $${nearGoal.targetAmount}). How can I reach it faster?` });
    }
    // Default
    if (insights.length === 0) {
      insights.push({ emoji: "💡", color: Colors.primary, text: "Analyse my finances", action: "Get an overview", prompt: "Give me a quick summary of my financial health and 3 actionable tips to improve it." });
    }
    return insights.slice(0, 3);
  }, [transactions, goals, budget, monthlySpending, topCategories]);

  async function pickPhoto(source: "camera" | "library") {
    setShowAttachMenu(false);
    try {
      let result;
      if (source === "camera") {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== "granted") { Alert.alert("Permission needed", "Camera access is required."); return; }
        result = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], base64: true, quality: 0.7, allowsEditing: true });
      } else {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== "granted") { Alert.alert("Permission needed", "Photo library access is required."); return; }
        result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], base64: true, quality: 0.7, allowsMultipleSelection: true, selectionLimit: 3 });
      }
      if (!result.canceled && result.assets) {
        const imgs: AttachedImage[] = result.assets.filter(a => a.base64).map(a => ({
          base64: a.base64!, mimeType: a.mimeType ?? "image/jpeg", uri: a.uri,
        }));
        setAttachedImages(prev => [...prev, ...imgs].slice(0, 3));
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (err) { console.error(err); }
  }

  async function pickDocument() {
    setShowAttachMenu(false);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "text/plain", "text/csv", "application/vnd.ms-excel",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "image/*"],
        multiple: true,
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets) {
        const isImg = (m: string) => m.startsWith("image/");
        const newFiles: AttachedFile[] = [];
        const newImgs: AttachedImage[] = [];

        for (const asset of result.assets) {
          if (isImg(asset.mimeType ?? "")) {
            // Treat as image — load base64
            try {
              const b64 = await readUriAsBase64(asset.uri);
              newImgs.push({ base64: b64, mimeType: asset.mimeType ?? "image/jpeg", uri: asset.uri });
            } catch {
              newFiles.push({ name: asset.name, mimeType: asset.mimeType ?? "application/octet-stream", uri: asset.uri, size: asset.size });
            }
          } else {
            newFiles.push({ name: asset.name, mimeType: asset.mimeType ?? "application/octet-stream", uri: asset.uri, size: asset.size });
          }
        }
        if (newImgs.length) setAttachedImages(prev => [...prev, ...newImgs].slice(0, 3));
        if (newFiles.length) setAttachedFiles(prev => [...prev, ...newFiles].slice(0, 3));
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (err) { console.error(err); }
  }

  function showAttach() {
    if (Platform.OS === "web") { pickPhoto("library"); return; }
    setShowAttachMenu(v => !v);
  }

  async function sendMessage(text?: string) {
    const content = (text ?? input).trim();
    if ((!content && attachedImages.length === 0 && attachedFiles.length === 0) || isStreaming) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const imgs = [...attachedImages];
    const files = [...attachedFiles];
    setInput("");
    setAttachedImages([]);
    setAttachedFiles([]);
    setShowAttachMenu(false);

    const userMsg: Message = {
      id: Date.now().toString(),
      role: "user",
      content,
      images: imgs.length > 0 ? imgs : undefined,
      files: files.length > 0 ? files : undefined,
    };
    setMessages(prev => [...prev, userMsg]);
    setIsStreaming(true);

    const aiId = (Date.now() + 1).toString();
    setMessages(prev => [...prev, { id: aiId, role: "assistant", content: "" }]);

    // Build message with file context
    let fullMessage = content || "Please analyze what I've attached.";
    if (files.length > 0) {
      fullMessage += `\n\n[Attached files: ${files.map(f => f.name).join(", ")}]`;
    }

    try {
      let accumulated = "";
      await streamAiChat(fullMessage, buildContext(), token, (chunk) => {
        accumulated += chunk;
        setMessages(prev => prev.map(m => m.id === aiId ? { ...m, content: accumulated } : m));
      }, imgs);
    } catch {
      setMessages(prev => prev.map(m => m.id === aiId
        ? { ...m, content: "Sorry, I couldn't connect. Please try again." } : m));
    } finally {
      setIsStreaming(false);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }

  const hasAttachment = attachedImages.length > 0 || attachedFiles.length > 0;
  const canSend = (input.trim().length > 0 || hasAttachment) && !isStreaming;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: Colors.background }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={tabBarHeight}
    >
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 10) }]}>
        <View style={styles.aiPill}>
          <Ionicons name="sparkles" size={16} color={Colors.background} />
          <Text style={styles.aiPillText}>AI Coach</Text>
        </View>
        <View style={styles.headerRight}>
          <View style={styles.onlineDot} />
          <Text style={styles.onlineText}>Online</Text>
        </View>
      </View>

      {/* Messages list */}
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={m => m.id}
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.messageList,
          { paddingBottom: Platform.OS === "web" ? tabBarHeight + 20 : 20 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        ListFooterComponent={
          isStreaming && messages[messages.length - 1]?.content === "" ? (
            <View style={styles.typingRow}>
              <View style={styles.aiAvatar}>
                <Ionicons name="sparkles" size={13} color={Colors.primary} />
              </View>
              <View style={styles.typingBubble}>
                <View style={styles.dotRow}>
                  {[0, 1, 2].map(i => <View key={i} style={[styles.dot, { opacity: 0.4 + i * 0.2 }]} />)}
                </View>
              </View>
            </View>
          ) : null
        }
        renderItem={({ item }) => <MessageBubble msg={item} />}
      />

      {/* Proactive insights + quick prompts */}
      {messages.length <= 1 && (
        <View style={styles.insightsPanel}>
          {/* Insight chips */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.insightChips} keyboardShouldPersistTaps="handled">
            {proactiveInsights.map((ins, i) => (
              <TouchableOpacity key={i} style={[styles.insightChip, { borderColor: `${ins.color}40` }]}
                onPress={() => sendMessage(ins.prompt)}>
                <Text style={styles.insightChipEmoji}>{ins.emoji}</Text>
                <View>
                  <Text style={styles.insightChipText}>{ins.text}</Text>
                  <Text style={[styles.insightChipAction, { color: ins.color }]}>{ins.action} →</Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
          {/* Action buttons */}
          <View style={styles.actionBtns}>
            {[
              { icon: "bar-chart-2", label: "Review subscriptions", prompt: "Which of my subscriptions are worth keeping and which should I cancel?" },
              { icon: "target", label: "Set budget limits", prompt: "Based on my spending, what budget limits should I set for each category?" },
              { icon: "trending-up", label: "Save more tips", prompt: "Give me 5 specific, actionable ways to save more money this month based on my spending habits." },
            ].map(a => (
              <TouchableOpacity key={a.label} style={styles.actionBtn} onPress={() => sendMessage(a.prompt)}>
                <Feather name={a.icon as any} size={14} color={Colors.primary} />
                <Text style={styles.actionBtnText}>{a.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {/* Attach menu popup */}
      {showAttachMenu && (
        <View style={styles.attachMenu}>
          <TouchableOpacity style={styles.attachOption} onPress={() => pickPhoto("camera")}>
            <View style={[styles.attachOptionIcon, { backgroundColor: `${Colors.primary}22` }]}>
              <Feather name="camera" size={18} color={Colors.primary} />
            </View>
            <Text style={styles.attachOptionText}>Take Photo</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.attachOption} onPress={() => pickPhoto("library")}>
            <View style={[styles.attachOptionIcon, { backgroundColor: `${Colors.purple}22` }]}>
              <Feather name="image" size={18} color={Colors.purple} />
            </View>
            <Text style={styles.attachOptionText}>Photo Library</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.attachOption} onPress={pickDocument}>
            <View style={[styles.attachOptionIcon, { backgroundColor: `${Colors.red}22` }]}>
              <Feather name="file-text" size={18} color={Colors.red} />
            </View>
            <Text style={styles.attachOptionText}>File (PDF, CSV…)</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Image + file preview strip */}
      {hasAttachment && (
        <View style={styles.previewStrip}>
          {attachedImages.map((img, i) => (
            <View key={`img-${i}`} style={styles.previewWrap}>
              <Image source={{ uri: img.uri }} style={styles.previewImg} />
              <TouchableOpacity style={styles.removeBadge} onPress={() => setAttachedImages(p => p.filter((_, idx) => idx !== i))}>
                <Feather name="x" size={9} color="#fff" />
              </TouchableOpacity>
            </View>
          ))}
          {attachedFiles.map((f, i) => (
            <View key={`file-${i}`} style={styles.filePreview}>
              <Feather name="file-text" size={16} color={Colors.red} />
              <Text style={styles.filePreviewName} numberOfLines={1}>{f.name}</Text>
              <TouchableOpacity onPress={() => setAttachedFiles(p => p.filter((_, idx) => idx !== i))}>
                <Feather name="x" size={14} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}

      {/* Input bar */}
      <View style={[
        styles.inputBar,
        { paddingBottom: Math.max(insets.bottom, Platform.OS === "web" ? tabBarHeight : 12) + (Platform.OS === "web" ? 0 : 4) },
      ]}>
        {/* Attach button */}
        <TouchableOpacity
          style={[styles.iconBtn, showAttachMenu && styles.iconBtnActive]}
          onPress={showAttach}
        >
          <Feather name="paperclip" size={19} color={showAttachMenu ? Colors.primary : Colors.textSecondary} />
        </TouchableOpacity>

        {/* Text input */}
        <TextInput
          ref={inputRef}
          style={styles.textInput}
          placeholder={hasAttachment ? "Add a message (optional)..." : "Ask your AI coach..."}
          placeholderTextColor={Colors.textMuted}
          value={input}
          onChangeText={setInput}
          multiline
          maxLength={800}
          onFocus={() => setShowAttachMenu(false)}
        />

        {/* Send */}
        <TouchableOpacity
          style={[styles.sendBtn, !canSend && styles.sendBtnOff]}
          onPress={() => sendMessage()}
          disabled={!canSend}
        >
          {isStreaming
            ? <ActivityIndicator size="small" color="#fff" />
            : <Feather name="send" size={17} color="#fff" />
          }
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  aiPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
  },
  aiPillText: { fontFamily: "Inter_700Bold", fontSize: 14, color: Colors.background },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 6 },
  onlineDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.primary },
  onlineText: { fontFamily: "Inter_500Medium", fontSize: 12, color: Colors.textSecondary },

  messageList: { paddingHorizontal: 14, paddingTop: 14 },

  bubbleRow: { flexDirection: "row", marginBottom: 14, alignItems: "flex-end", gap: 8 },
  bubbleRowUser: { justifyContent: "flex-end" },
  bubbleRowAI: { justifyContent: "flex-start" },
  aiAvatar: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: `${Colors.primary}22`,
    alignItems: "center", justifyContent: "center", flexShrink: 0,
  },
  bubble: { maxWidth: "80%", borderRadius: 18, overflow: "hidden", padding: 12 },
  bubbleUser: { backgroundColor: Colors.primary, borderBottomRightRadius: 4 },
  bubbleAI: { backgroundColor: Colors.card, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: Colors.border },
  bubbleText: { fontSize: 15, lineHeight: 22 },
  bubbleTextUser: { fontFamily: "Inter_500Medium", color: Colors.background },
  bubbleTextAI: { fontFamily: "Inter_400Regular", color: Colors.text },
  msgImg: { width: 160, height: 110, borderRadius: 10, marginRight: 6 },

  fileChip: {
    flexDirection: "row", alignItems: "center", gap: 5,
    borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4,
    backgroundColor: Colors.cardDarker,
  },
  fileChipText: { fontFamily: "Inter_500Medium", fontSize: 12, maxWidth: 160 },

  typingRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 4, marginBottom: 8 },
  typingBubble: {
    backgroundColor: Colors.card, borderRadius: 18, borderBottomLeftRadius: 4,
    paddingHorizontal: 16, paddingVertical: 14, borderWidth: 1, borderColor: Colors.border,
  },
  dotRow: { flexDirection: "row", gap: 5 },
  dot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: Colors.primary },

  insightsPanel: { borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: 8, paddingBottom: 4 },
  insightChips: { paddingHorizontal: 14, paddingVertical: 4, gap: 8 },
  insightChip: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: Colors.card, borderRadius: 14,
    paddingHorizontal: 12, paddingVertical: 10,
    borderWidth: 1,
  },
  insightChipEmoji: { fontSize: 20 },
  insightChipText: { fontFamily: "Inter_600SemiBold", fontSize: 12, color: Colors.text },
  insightChipAction: { fontFamily: "Inter_500Medium", fontSize: 11, marginTop: 2 },
  actionBtns: { flexDirection: "row", flexWrap: "wrap", gap: 6, paddingHorizontal: 14, paddingBottom: 4, paddingTop: 6 },
  actionBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: `${Colors.primary}15`, borderRadius: 20,
    paddingHorizontal: 12, paddingVertical: 7,
    borderWidth: 1, borderColor: `${Colors.primary}25`,
  },
  actionBtnText: { fontFamily: "Inter_500Medium", fontSize: 12, color: Colors.primary },

  attachMenu: {
    marginHorizontal: 14, marginBottom: 6,
    backgroundColor: Colors.card,
    borderRadius: 16, borderWidth: 1, borderColor: Colors.border,
    paddingVertical: 4,
  },
  attachOption: {
    flexDirection: "row", alignItems: "center", gap: 12,
    paddingHorizontal: 16, paddingVertical: 12,
  },
  attachOptionIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  attachOptionText: { fontFamily: "Inter_600SemiBold", fontSize: 15, color: Colors.text },

  previewStrip: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: 14, paddingBottom: 6 },
  previewWrap: { position: "relative" },
  previewImg: { width: 58, height: 58, borderRadius: 10, borderWidth: 2, borderColor: Colors.primary },
  removeBadge: {
    position: "absolute", top: -5, right: -5, width: 17, height: 17,
    borderRadius: 9, backgroundColor: Colors.red, alignItems: "center", justifyContent: "center",
  },
  filePreview: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: Colors.card, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6,
    borderWidth: 1, borderColor: Colors.border, maxWidth: 200,
  },
  filePreviewName: { fontFamily: "Inter_500Medium", fontSize: 12, color: Colors.text, flex: 1 },

  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.background,
  },
  iconBtn: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.border,
    alignItems: "center", justifyContent: "center",
  },
  iconBtnActive: { borderColor: Colors.primary, backgroundColor: `${Colors.primary}18` },
  textInput: {
    flex: 1,
    minHeight: 42,
    maxHeight: 120,
    backgroundColor: Colors.card,
    borderRadius: 21,
    paddingHorizontal: 16,
    paddingVertical: Platform.OS === "ios" ? 11 : 9,
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    color: Colors.text,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  sendBtn: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: Colors.primary, alignItems: "center", justifyContent: "center",
  },
  sendBtnOff: { opacity: 0.4 },
});
