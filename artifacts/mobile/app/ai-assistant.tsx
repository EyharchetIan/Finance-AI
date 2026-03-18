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
import { Feather, Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";
import { streamAiChat, AttachedImage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useFinance } from "@/context/FinanceContext";
import Colors from "@/constants/colors";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  images?: AttachedImage[];
}

const QUICK_PROMPTS = [
  "How are my finances looking?",
  "What's my biggest spending category?",
  "Scan this receipt 📷",
  "How long until I hit my savings goals?",
  "Where can I cut spending this month?",
  "Am I on track with my budget?",
];

function MessageBubble({ msg }: { msg: Message }) {
  const isUser = msg.role === "user";
  return (
    <View style={[styles.bubbleRow, isUser ? styles.bubbleRowUser : styles.bubbleRowAI]}>
      {!isUser && (
        <View style={styles.aiAvatar}>
          <Ionicons name="sparkles" size={14} color={Colors.primary} />
        </View>
      )}
      <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAI]}>
        {/* Attached images */}
        {msg.images && msg.images.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.imgRow}>
            {msg.images.map((img, i) => (
              <Image
                key={i}
                source={{ uri: img.uri }}
                style={styles.attachedImg}
              />
            ))}
          </ScrollView>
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

export default function AIAssistantScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { transactions, goals, budget } = useFinance();
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content: "Hi! I'm your SmartMoney AI. I can answer questions about your finances, analyze your spending, help you hit goals faster — and if you take a photo of a receipt, I'll read it for you. What's on your mind?",
    },
  ]);
  const [input, setInput] = useState("");
  const [attachedImages, setAttachedImages] = useState<AttachedImage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const listRef = useRef<FlatList>(null);

  const buildContext = useCallback(() => {
    const totalSpend = transactions.filter(t => t.type === "expense").reduce((a, t) => a + t.amount, 0);
    const totalIncome = transactions.filter(t => t.type === "income").reduce((a, t) => a + t.amount, 0);
    const goalsSummary = goals.map((g: any) =>
      `${g.emoji}${g.title}: ${Math.round((g.currentAmount / Math.max(g.targetAmount, 1)) * 100)}% done`
    ).join(", ");
    return `${transactions.length} transactions. Spending: $${totalSpend.toFixed(0)}, Income: $${totalIncome.toFixed(0)}, Net: $${(totalIncome - totalSpend).toFixed(0)}. Goals: ${goalsSummary || "none"}.`;
  }, [transactions, goals]);

  async function pickImage(source: "library" | "camera") {
    try {
      let result;
      if (source === "camera") {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== "granted") {
          Alert.alert("Permission needed", "Camera access is required to take photos.");
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          mediaTypes: ["images"],
          base64: true,
          quality: 0.7,
          allowsEditing: true,
        });
      } else {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== "granted") {
          Alert.alert("Permission needed", "Photo library access is required.");
          return;
        }
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          base64: true,
          quality: 0.7,
          allowsMultipleSelection: true,
          selectionLimit: 3,
        });
      }

      if (!result.canceled && result.assets) {
        const newImgs: AttachedImage[] = result.assets
          .filter(a => a.base64)
          .map(a => ({
            base64: a.base64!,
            mimeType: a.mimeType ?? "image/jpeg",
            uri: a.uri,
          }));
        setAttachedImages(prev => [...prev, ...newImgs].slice(0, 3));
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (err) {
      console.error("Image pick error:", err);
    }
  }

  function showImagePicker() {
    if (Platform.OS === "web") {
      pickImage("library");
      return;
    }
    Alert.alert("Attach Photo", "Choose a source", [
      { text: "Camera", onPress: () => pickImage("camera") },
      { text: "Photo Library", onPress: () => pickImage("library") },
      { text: "Cancel", style: "cancel" },
    ]);
  }

  async function sendMessage(text?: string) {
    const content = (text ?? input).trim();
    if ((!content && attachedImages.length === 0) || isStreaming) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const imgs = [...attachedImages];
    setInput("");
    setAttachedImages([]);

    const userMsg: Message = {
      id: Date.now().toString(),
      role: "user",
      content,
      images: imgs.length > 0 ? imgs : undefined,
    };
    setMessages(prev => [...prev, userMsg]);
    setIsStreaming(true);

    const aiId = (Date.now() + 1).toString();
    setMessages(prev => [...prev, { id: aiId, role: "assistant", content: "" }]);

    try {
      let accumulated = "";
      await streamAiChat(
        content || "Please analyze the image(s) I've attached and tell me what you see related to my finances.",
        buildContext(),
        token,
        (chunk) => {
          accumulated += chunk;
          setMessages(prev =>
            prev.map(m => m.id === aiId ? { ...m, content: accumulated } : m)
          );
        },
        imgs
      );
    } catch {
      setMessages(prev =>
        prev.map(m => m.id === aiId
          ? { ...m, content: "Sorry, I couldn't connect. Please try again." }
          : m
        )
      );
    } finally {
      setIsStreaming(false);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }

  const canSend = (input.trim().length > 0 || attachedImages.length > 0) && !isStreaming;

  return (
    <View style={[styles.container, { backgroundColor: Colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + (Platform.OS === "web" ? 20 : 8) }]}>
        <View style={styles.headerLeft}>
          <View style={styles.aiGlow}>
            <Ionicons name="sparkles" size={20} color="#fff" />
          </View>
          <View>
            <Text style={styles.headerTitle}>AI Assistant</Text>
            <Text style={styles.headerSubtitle}>Powered by SmartMoney AI</Text>
          </View>
        </View>
        <TouchableOpacity style={styles.closeBtn} onPress={() => router.back()}>
          <Feather name="x" size={20} color={Colors.text} />
        </TouchableOpacity>
      </View>

      {/* Messages */}
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={m => m.id}
        contentContainerStyle={styles.messageList}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        ListFooterComponent={
          isStreaming && messages[messages.length - 1]?.content === "" ? (
            <View style={styles.typingRow}>
              <View style={styles.aiAvatar}>
                <Ionicons name="sparkles" size={14} color={Colors.primary} />
              </View>
              <View style={styles.typingBubble}>
                <ActivityIndicator size="small" color={Colors.primary} />
                <Text style={styles.typingText}>Thinking...</Text>
              </View>
            </View>
          ) : null
        }
        renderItem={({ item }) => <MessageBubble msg={item} />}
      />

      {/* Quick prompts — only shown at the start */}
      {messages.length <= 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickList}
          style={styles.quickScroll}
        >
          {QUICK_PROMPTS.map(p => (
            <TouchableOpacity
              key={p}
              style={styles.quickChip}
              onPress={() => p.includes("📷") ? showImagePicker() : sendMessage(p)}
            >
              <Text style={styles.quickText}>{p}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {/* Attached image previews */}
      {attachedImages.length > 0 && (
        <View style={styles.previewRow}>
          {attachedImages.map((img, i) => (
            <View key={i} style={styles.previewWrap}>
              <Image source={{ uri: img.uri }} style={styles.previewImg} />
              <TouchableOpacity
                style={styles.removeBtn}
                onPress={() => setAttachedImages(prev => prev.filter((_, idx) => idx !== i))}
              >
                <Feather name="x" size={10} color="#fff" />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}

      {/* Input bar */}
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={0}
      >
        <View style={[styles.inputBar, { paddingBottom: insets.bottom + (Platform.OS === "web" ? 20 : 8) }]}>
          {/* Camera / image attach */}
          <TouchableOpacity style={styles.attachBtn} onPress={showImagePicker}>
            <Feather name="camera" size={20} color={attachedImages.length > 0 ? Colors.primary : Colors.textSecondary} />
          </TouchableOpacity>

          <TextInput
            style={styles.textInput}
            placeholder="Ask anything about your finances..."
            placeholderTextColor={Colors.textMuted}
            value={input}
            onChangeText={setInput}
            multiline
            maxLength={600}
            onSubmitEditing={() => sendMessage()}
          />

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
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  aiGlow: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 6,
  },
  headerTitle: { fontFamily: "Inter_700Bold", fontSize: 17, color: Colors.text },
  headerSubtitle: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textSecondary },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
  },

  messageList: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 8 },

  bubbleRow: { flexDirection: "row", marginBottom: 14, alignItems: "flex-end", gap: 8 },
  bubbleRowUser: { justifyContent: "flex-end" },
  bubbleRowAI: { justifyContent: "flex-start" },
  aiAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: `${Colors.primary}25`,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  bubble: { maxWidth: "80%", borderRadius: 18, overflow: "hidden" },
  bubbleUser: {
    backgroundColor: Colors.primary,
    borderBottomRightRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleAI: {
    backgroundColor: Colors.card,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleText: { fontSize: 15, lineHeight: 22 },
  bubbleTextUser: { fontFamily: "Inter_500Medium", color: Colors.background },
  bubbleTextAI: { fontFamily: "Inter_400Regular", color: Colors.text },

  imgRow: { marginBottom: 6 },
  attachedImg: { width: 160, height: 110, borderRadius: 10, marginRight: 6 },

  typingRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 36, marginBottom: 10 },
  typingBubble: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.card,
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  typingText: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary },

  quickScroll: { flexGrow: 0 },
  quickList: { paddingHorizontal: 14, gap: 8, paddingVertical: 8 },
  quickChip: {
    backgroundColor: Colors.card,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  quickText: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.textSecondary },

  previewRow: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 2,
  },
  previewWrap: { position: "relative" },
  previewImg: { width: 60, height: 60, borderRadius: 10, borderWidth: 2, borderColor: Colors.primary },
  removeBtn: {
    position: "absolute",
    top: -6,
    right: -6,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Colors.red,
    alignItems: "center",
    justifyContent: "center",
  },

  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  attachBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.card,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  textInput: {
    flex: 1,
    minHeight: 42,
    maxHeight: 110,
    backgroundColor: Colors.card,
    borderRadius: 21,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    color: Colors.text,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnOff: { opacity: 0.4 },
});
