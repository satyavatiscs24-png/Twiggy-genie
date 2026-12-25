import React, { useState } from "react";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme-context";
import { mobileApi, MobileApiError } from "@/lib/api";
import { Colors, formatInr } from "@/lib/theme";
import type { PendingConfirmationSummary, ToolTraceItem } from "@/lib/types";

interface Msg {
  id: string;
  role: "user" | "assistant";
  content: string;
  tools?: ToolTraceItem[];
}

export default function ChatTab() {
  const router = useRouter();
  const { token, refreshCart } = useAuth();
  const { palette } = useTheme();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [convId, setConvId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingConfirmationSummary | null>(null);
  const [stepOneConfirmed, setStepOneConfirmed] = useState(false);

  const send = async () => {
    if (!token || !input.trim() || sending) return;
    const text = input.trim();
    setInput("");
    setError(null);
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", content: text }]);
    setSending(true);
    try {
      const res = await mobileApi.sendChat(token, text, convId);
      setConvId(res.conversation_id);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: res.reply,
          tools: res.tool_trace,
        },
      ]);
      if (res.pending_confirmation) {
        setPending(res.pending_confirmation);
        setStepOneConfirmed(false);
      }
      await refreshCart();
    } catch (err) {
      setError(
        err instanceof MobileApiError
          ? err.message
          : "Unable to reach Genie AI service."
      );
    } finally {
      setSending(false);
    }
  };

  const confirmOrder = async (second: boolean) => {
    if (!token || !pending) return;
    if (pending.requires_second_confirmation && !second) {
      setStepOneConfirmed(true);
      return;
    }
    try {
      await mobileApi.confirmOrder(token, {
        confirmation_token: pending.confirmation_token,
        explicit_user_confirmation: true,
        high_value_second_confirmation: second,
        payment_method: "upi",
      });
      setPending(null);
      setStepOneConfirmed(false);
      await refreshCart();
      router.push("/(tabs)/orders");
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : "Confirmation failed.");
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={90}
    >
      <FlatList
        style={{ flex: 1 }}
        contentContainerStyle={styles.list}
        data={messages}
        keyExtractor={(m) => m.id}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Image
              source={require("../../assets/genie-girl-hero.jpg")}
              style={{ width: 96, height: 96, borderRadius: 48, borderWidth: 3, borderColor: palette.primary }}
            />
            <Text style={[styles.emptyTitle, { color: palette.ink }]}>Ask Twiggy Genie</Text>
            <Text style={[styles.emptySub, { color: palette.inkMuted }]}>
              Real Gemini 3.5 Flash-Lite + remote MCP tools on the shared FastAPI backend.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={[styles.bubble, item.role === "user" ? styles.userBubble : styles.aiBubble]}>
            <Text style={[styles.bubbleText, item.role === "user" && { color: Colors.white }]}>
              {item.content}
            </Text>
            {item.tools && item.tools.length > 0 && (
              <View style={styles.toolWrap}>
                {item.tools.map((t, i) => (
                  <Text key={i} style={styles.toolChip}>
                    {t.tool_name} ({t.latency_ms}ms)
                  </Text>
                ))}
              </View>
            )}
          </View>
        )}
        ListFooterComponent={
          <>
            {sending && (
              <View style={styles.thinking}>
                <Image
                  source={require("../../assets/genie-girl-thinking.jpg")}
                  style={{ width: 34, height: 34, borderRadius: 17 }}
                />
                <ActivityIndicator size="small" color={palette.primary} />
                <Text style={[styles.thinkingText, { color: palette.primary }]}>
                  Genie is thinking & invoking MCP tools...
                </Text>
              </View>
            )}
            {pending && (
              <View style={styles.confirmCard}>
                <Text style={styles.confirmTitle}>
                  Confirm Order · {formatInr(pending.total_inr)}
                </Text>
                <Text style={styles.confirmMeta}>
                  {pending.restaurant_name} · ETA ~{pending.eta_minutes} min
                </Text>
                {pending.requires_second_confirmation && stepOneConfirmed && (
                  <Text style={styles.hvWarn}>
                    Total exceeds ₹2,000 — tap again for second confirmation.
                  </Text>
                )}
                <Pressable
                  style={styles.confirmBtn}
                  onPress={() => confirmOrder(stepOneConfirmed)}
                >
                  <Text style={styles.confirmBtnText}>
                    {pending.requires_second_confirmation && !stepOneConfirmed
                      ? "Step 1: Confirm Details"
                      : `Place Order (${formatInr(pending.total_inr)})`}
                  </Text>
                </Pressable>
              </View>
            )}
            {error && <Text style={styles.error}>{error}</Text>}
          </>
        }
      />

      <View style={styles.composer}>
        <TextInput
          style={styles.input}
          placeholder="Find spicy veg under ₹300..."
          placeholderTextColor={Colors.inkMuted}
          value={input}
          onChangeText={setInput}
        />
        <Pressable disabled={sending || !input.trim()} style={styles.sendBtn} onPress={send}>
          <Text style={styles.sendText}>Send</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ivory },
  list: { padding: 14, gap: 10 },
  empty: { paddingVertical: 40, alignItems: "center", gap: 6 },
  emptyTitle: { fontSize: 18, fontWeight: "800", color: Colors.ink },
  emptySub: { fontSize: 12, color: Colors.inkMuted, textAlign: "center", maxWidth: 260 },
  bubble: { maxWidth: "86%", borderRadius: 20, padding: 13 },
  userBubble: { alignSelf: "flex-end", backgroundColor: Colors.royalPurple },
  aiBubble: {
    alignSelf: "flex-start",
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.lavenderBorder,
  },
  bubbleText: { fontSize: 13, lineHeight: 19, color: Colors.ink },
  toolWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
  toolChip: {
    fontSize: 10,
    fontWeight: "700",
    color: Colors.success,
    backgroundColor: Colors.successBg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  thinking: { flexDirection: "row", alignItems: "center", gap: 8, padding: 8 },
  thinkingText: { fontSize: 12, color: Colors.royalPurple, fontWeight: "600" },
  confirmCard: {
    marginTop: 8,
    backgroundColor: Colors.lavender,
    borderWidth: 1.5,
    borderColor: Colors.royalPurple,
    borderRadius: 20,
    padding: 14,
    gap: 6,
  },
  confirmTitle: { fontSize: 15, fontWeight: "800", color: Colors.ink },
  confirmMeta: { fontSize: 12, color: Colors.inkMuted },
  hvWarn: { fontSize: 12, fontWeight: "700", color: Colors.warning },
  confirmBtn: {
    backgroundColor: Colors.royalPurple,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: "center",
    marginTop: 4,
  },
  confirmBtnText: { color: Colors.white, fontSize: 13, fontWeight: "700" },
  error: { color: Colors.danger, fontSize: 12, marginTop: 6 },
  composer: {
    flexDirection: "row",
    padding: 12,
    gap: 8,
    backgroundColor: Colors.white,
    borderTopWidth: 1,
    borderTopColor: Colors.lavenderBorder,
  },
  input: {
    flex: 1,
    backgroundColor: Colors.ivory,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: Colors.lavenderBorder,
  },
  sendBtn: {
    backgroundColor: Colors.royalPurple,
    borderRadius: 16,
    paddingHorizontal: 18,
    justifyContent: "center",
  },
  sendText: { color: Colors.white, fontWeight: "700", fontSize: 13 },
});
