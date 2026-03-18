import React, { useState, useRef, useCallback } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  TextInput, Platform, KeyboardAvoidingView, ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather, Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { streamAiChat } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useFinance } from "@/context/FinanceContext";
import Colors from "@/constants/colors";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
}

const QUICK_PROMPTS = [
  "Where is my money going?",
  "What subscriptions should I cancel?",
  "How can I save more this month?",
  "Analyze my spending habits",
  "What can I cut to reach my goals faster?",
];

function MessageBubble({ msg }: { msg: Message }) {
  const isUser = msg.role === "user";
  return (
    <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAssistant]}>
      {!isUser && (
        <View style={styles.aiAvatar}>
          <Ionicons name="sparkles" size={14} color={Colors.primary} />
        </View>
      )}
      <View style={[styles.bubbleContent, isUser ? styles.bubbleContentUser : styles.bubbleContentAssistant]}>
        <Text style={[styles.bubbleText, isUser ? styles.bubbleTextUser : styles.bubbleTextAssistant]}>
          {msg.content}
        </Text>
      </View>
    </View>
  );
}

export default function AIScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { transactions, goals, budget } = useFinance();
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content: "Hi! I'm your SmartMoney AI coach. I can help you analyze your spending, optimize your budget, evaluate purchases, and reach your financial goals faster. What would you like to know?",
    },
  ]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const listRef = useRef<FlatList>(null);

  const buildContext = useCallback(() => {
    const totalSpending = transactions.filter(t => t.type === "expense").reduce((a, t) => a + t.amount, 0);
    const totalIncome = transactions.filter(t => t.type === "income").reduce((a, t) => a + t.amount, 0);
    return `User has ${transactions.length} transactions. Total spending: $${totalSpending.toFixed(0)}, Income: $${totalIncome.toFixed(0)}, Net: $${(totalIncome - totalSpending).toFixed(0)}. Goals: ${goals.map((g: any) => `${g.emoji}${g.title} (${Math.round((g.currentAmount / Math.max(g.targetAmount, 1)) * 100)}% complete)`).join(", ") || "none"}.`;
  }, [transactions, goals]);

  async function sendMessage(text?: string) {
    const content = text ?? input.trim();
    if (!content || isStreaming) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setInput("");

    const userMsg: Message = { id: Date.now().toString(), role: "user", content };
    setMessages(prev => [...prev, userMsg]);
    setIsStreaming(true);

    const aiId = (Date.now() + 1).toString();
    setMessages(prev => [...prev, { id: aiId, role: "assistant", content: "" }]);

    try {
      let accumulated = "";
      await streamAiChat(content, buildContext(), token, (chunk) => {
        accumulated += chunk;
        setMessages(prev =>
          prev.map(m => m.id === aiId ? { ...m, content: accumulated } : m)
        );
      });
    } catch (err) {
      setMessages(prev =>
        prev.map(m => m.id === aiId ? { ...m, content: "Sorry, I couldn't connect. Please try again." } : m)
      );
    } finally {
      setIsStreaming(false);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: Colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 8) }]}>
        <View style={styles.aiIcon}>
          <Ionicons name="sparkles" size={20} color={Colors.background} />
        </View>
        <View>
          <Text style={styles.title}>AI Coach</Text>
          <Text style={styles.subtitle}>Your smart finance advisor</Text>
        </View>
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
            <View style={styles.typing}>
              <ActivityIndicator size="small" color={Colors.primary} />
              <Text style={styles.typingText}>Thinking...</Text>
            </View>
          ) : null
        }
        renderItem={({ item }) => <MessageBubble msg={item} />}
      />

      {/* Quick Prompts */}
      {messages.length <= 1 && (
        <FlatList
          data={QUICK_PROMPTS}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickList}
          keyExtractor={p => p}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.quickChip} onPress={() => sendMessage(item)}>
              <Text style={styles.quickChipText}>{item}</Text>
            </TouchableOpacity>
          )}
        />
      )}

      {/* Input */}
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={0}
      >
        <View style={[styles.inputRow, { paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 8) }]}>
          <TextInput
            style={styles.input}
            placeholder="Ask your AI coach..."
            placeholderTextColor={Colors.textMuted}
            value={input}
            onChangeText={setInput}
            multiline
            maxLength={500}
            onSubmitEditing={() => sendMessage()}
          />
          <TouchableOpacity
            style={[styles.sendBtn, (!input.trim() || isStreaming) && styles.sendBtnDisabled]}
            onPress={() => sendMessage()}
            disabled={!input.trim() || isStreaming}
          >
            {isStreaming ? (
              <ActivityIndicator size="small" color={Colors.background} />
            ) : (
              <Feather name="send" size={18} color={Colors.background} />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row", alignItems: "center", gap: 12,
    paddingHorizontal: 20, paddingBottom: 12,
  },
  aiIcon: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.primary,
    alignItems: "center", justifyContent: "center",
  },
  title: { fontFamily: "Inter_700Bold", fontSize: 20, color: Colors.text },
  subtitle: { fontFamily: "Inter_400Regular", fontSize: 12, color: Colors.textSecondary },
  messageList: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
  bubble: { flexDirection: "row", marginBottom: 12, gap: 8 },
  bubbleUser: { justifyContent: "flex-end" },
  bubbleAssistant: { justifyContent: "flex-start" },
  aiAvatar: {
    width: 28, height: 28, borderRadius: 14, backgroundColor: `${Colors.primary}22`,
    alignItems: "center", justifyContent: "center", marginTop: 4,
  },
  bubbleContent: { maxWidth: "78%", borderRadius: 18, padding: 14 },
  bubbleContentUser: { backgroundColor: Colors.primary, borderBottomRightRadius: 4 },
  bubbleContentAssistant: { backgroundColor: Colors.card, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: Colors.border },
  bubbleText: { fontSize: 15, lineHeight: 22 },
  bubbleTextUser: { fontFamily: "Inter_500Medium", color: Colors.background },
  bubbleTextAssistant: { fontFamily: "Inter_400Regular", color: Colors.text },
  typing: { flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 48, paddingBottom: 8 },
  typingText: { fontFamily: "Inter_400Regular", fontSize: 13, color: Colors.textSecondary },
  quickList: { paddingHorizontal: 16, gap: 8, paddingBottom: 10 },
  quickChip: {
    backgroundColor: Colors.card, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8,
    borderWidth: 1, borderColor: Colors.border,
  },
  quickChipText: { fontFamily: "Inter_500Medium", fontSize: 13, color: Colors.textSecondary },
  inputRow: {
    flexDirection: "row", alignItems: "flex-end", gap: 10,
    paddingHorizontal: 16, paddingTop: 10,
    borderTopWidth: 1, borderTopColor: Colors.border,
  },
  input: {
    flex: 1, backgroundColor: Colors.card, borderRadius: 20, paddingHorizontal: 16,
    paddingVertical: 10, fontFamily: "Inter_400Regular", fontSize: 15, color: Colors.text,
    borderWidth: 1, borderColor: Colors.border, maxHeight: 100,
  },
  sendBtn: {
    width: 42, height: 42, borderRadius: 21, backgroundColor: Colors.primary,
    alignItems: "center", justifyContent: "center",
  },
  sendBtnDisabled: { opacity: 0.5 },
});
