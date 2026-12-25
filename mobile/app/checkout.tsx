import React, { useState } from "react";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useAuth } from "@/lib/auth";
import { mobileApi, MobileApiError } from "@/lib/api";
import { CITY_DEFAULT_COORDS, Colors, formatInr } from "@/lib/theme";
import type { OrderPrepareResponse } from "@/lib/types";

export default function CheckoutScreen() {
  const router = useRouter();
  const { token, user, cart, refreshCart } = useAuth();
  const [paymentMethod, setPaymentMethod] = useState<"upi" | "card" | "wallet">("upi");
  const [prepared, setPrepared] = useState<OrderPrepareResponse | null>(null);
  const [explicitConfirmed, setExplicitConfirmed] = useState(false);
  const [secondConfirmed, setSecondConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);

  const handlePrepare = async () => {
    if (!token) return;
    setBusy(true);
    try {
      const coords = CITY_DEFAULT_COORDS[user?.city || "Bengaluru"] || CITY_DEFAULT_COORDS.Bengaluru;
      setPrepared(await mobileApi.prepareOrder(token, { user_lat: coords.lat, user_lng: coords.lng }));
      setExplicitConfirmed(false);
      setSecondConfirmed(false);
    } catch (err) {
      Alert.alert("Error", err instanceof MobileApiError ? err.message : "Prepare failed.");
    } finally {
      setBusy(false);
    }
  };

  const handlePlace = async () => {
    if (!token || !prepared || busy) return;
    if (!explicitConfirmed) {
      Alert.alert("Confirmation Required", "Tap the confirmation toggle first.");
      return;
    }
    if (prepared.requires_second_confirmation && !secondConfirmed) {
      Alert.alert("Second Confirmation Required", "Orders above ₹2,000 require a second approval.");
      return;
    }
    setBusy(true);
    try {
      const order = await mobileApi.confirmOrder(token, {
        confirmation_token: prepared.confirmation_token,
        explicit_user_confirmation: true,
        high_value_second_confirmation: prepared.requires_second_confirmation
          ? secondConfirmed
          : false,
        payment_method: paymentMethod,
      });
      await refreshCart();
      router.replace(`/orders/${order.id}/success`);
    } catch (err) {
      Alert.alert("Blocked", err instanceof MobileApiError ? err.message : "Order failed.");
      setBusy(false);
    }
  };

  if (!cart || cart.items.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={{ color: Colors.inkMuted }}>Your cart is empty.</Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Payment Method</Text>
        <View style={styles.payRow}>
          {(["upi", "card", "wallet"] as const).map((m) => (
            <Pressable
              key={m}
              onPress={() => setPaymentMethod(m)}
              style={[styles.payBtn, paymentMethod === m && styles.payBtnActive]}
            >
              <Text style={[styles.payText, paymentMethod === m && styles.payTextActive]}>
                {m.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>{cart.restaurant_name}</Text>
        <Text style={styles.meta}>
          {cart.item_count} items · Total {formatInr(cart.total_inr)}
        </Text>

        {!prepared ? (
          <Pressable disabled={busy} style={styles.primaryBtn} onPress={handlePrepare}>
            {busy ? (
              <ActivityIndicator color={Colors.white} />
            ) : (
              <Text style={styles.primaryText}>Review Authoritative Total & ETA</Text>
            )}
          </Pressable>
        ) : (
          <View style={{ gap: 10, marginTop: 6 }}>
            <Text style={styles.summaryLine}>
              Final Total: {formatInr(prepared.total_inr)} · ETA ~{prepared.eta_minutes} min
            </Text>

            <Pressable
              style={[styles.checkRow, explicitConfirmed && styles.checkActive]}
              onPress={() => setExplicitConfirmed((v) => !v)}
            >
              <Text style={styles.checkText}>
                {explicitConfirmed ? "☑ " : "☐ "}I explicitly confirm placing this order.
              </Text>
            </Pressable>

            {prepared.requires_second_confirmation && (
              <Pressable
                style={[styles.checkRow, styles.checkWarn, secondConfirmed && styles.checkActive]}
                onPress={() => setSecondConfirmed((v) => !v)}
              >
                <Text style={styles.checkWarnText}>
                  {secondConfirmed ? "☑ " : "☐ "}Second confirm: order exceeds ₹2,000.
                </Text>
              </Pressable>
            )}

            <Pressable disabled={busy} style={styles.primaryBtn} onPress={handlePlace}>
              {busy ? (
                <ActivityIndicator color={Colors.white} />
              ) : (
                <Text style={styles.primaryText}>
                  Place Order ({formatInr(prepared.total_inr)})
                </Text>
              )}
            </Pressable>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, backgroundColor: Colors.ivory, flexGrow: 1 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.lavenderBorder,
    gap: 10,
  },
  title: { fontSize: 17, fontWeight: "800", color: Colors.ink },
  meta: { fontSize: 13, color: Colors.inkMuted },
  payRow: { flexDirection: "row", gap: 8 },
  payBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: Colors.lavenderBorder,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
  },
  payBtnActive: { backgroundColor: Colors.lavender, borderColor: Colors.royalPurple },
  payText: { fontSize: 12, fontWeight: "700", color: Colors.inkMuted },
  payTextActive: { color: Colors.royalPurple },
  summaryLine: { fontSize: 14, fontWeight: "800", color: Colors.royalPurple },
  checkRow: {
    borderWidth: 1,
    borderColor: Colors.lavenderBorder,
    borderRadius: 12,
    padding: 12,
  },
  checkActive: { borderColor: Colors.royalPurple, backgroundColor: Colors.lavender },
  checkText: { fontSize: 12, fontWeight: "700", color: Colors.ink },
  checkWarn: { borderColor: "#FCD34D", backgroundColor: Colors.warningBg },
  checkWarnText: { fontSize: 12, fontWeight: "700", color: Colors.warning },
  primaryBtn: {
    backgroundColor: Colors.royalPurple,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryText: { color: Colors.white, fontSize: 14, fontWeight: "800" },
});
