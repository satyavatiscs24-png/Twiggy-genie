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

export default function CartScreen() {
  const router = useRouter();
  const { token, user, cart, setCart, refreshCart } = useAuth();
  const [prepared, setPrepared] = useState<OrderPrepareResponse | null>(null);
  const [stepOneDone, setStepOneDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const changeQty = async (itemId: string, qty: number) => {
    if (!token) return;
    try {
      const next =
        qty <= 0
          ? await mobileApi.removeCartItem(token, itemId)
          : await mobileApi.updateCartItem(token, itemId, qty);
      setCart(next);
      setPrepared(null);
    } catch (err) {
      Alert.alert("Error", err instanceof MobileApiError ? err.message : "Update failed.");
    }
  };

  const prepare = async () => {
    if (!token) return;
    setBusy(true);
    try {
      const coords = CITY_DEFAULT_COORDS[user?.city || "Bengaluru"] || CITY_DEFAULT_COORDS.Bengaluru;
      setPrepared(
        await mobileApi.prepareOrder(token, { user_lat: coords.lat, user_lng: coords.lng })
      );
      setStepOneDone(false);
    } catch (err) {
      Alert.alert("Error", err instanceof MobileApiError ? err.message : "Could not prepare.");
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (!token || !prepared) return;
    if (prepared.requires_second_confirmation && !stepOneDone) {
      setStepOneDone(true);
      return;
    }
    setBusy(true);
    try {
      await mobileApi.confirmOrder(token, {
        confirmation_token: prepared.confirmation_token,
        explicit_user_confirmation: true,
        high_value_second_confirmation: stepOneDone,
        payment_method: "upi",
      });
      await refreshCart();
      router.replace("/(tabs)/orders");
    } catch (err) {
      Alert.alert("Blocked", err instanceof MobileApiError ? err.message : "Order failed.");
    } finally {
      setBusy(false);
    }
  };

  if (!cart || cart.items.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>Your cart is empty.</Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.heading}>{cart.restaurant_name}</Text>

      {cart.items.map((item) => (
        <View key={item.id} style={styles.rowCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.dish}>{item.dish_name}</Text>
            <Text style={styles.meta}>
              {formatInr(item.unit_price_inr)} × {item.quantity} = {formatInr(item.line_total_inr)}
            </Text>
          </View>
          <View style={styles.qty}>
            <Pressable style={styles.qtyBtn} onPress={() => changeQty(item.id, item.quantity - 1)}>
              <Text style={styles.qtyText}>-</Text>
            </Pressable>
            <Text style={styles.qtyVal}>{item.quantity}</Text>
            <Pressable style={styles.qtyBtn} onPress={() => changeQty(item.id, item.quantity + 1)}>
              <Text style={styles.qtyText}>+</Text>
            </Pressable>
          </View>
        </View>
      ))}

      <View style={styles.summary}>
        <Text style={styles.sumLine}>Subtotal: {formatInr(cart.subtotal_inr)}</Text>
        <Text style={styles.sumLine}>Delivery: {formatInr(cart.delivery_fee_inr)}</Text>
        <Text style={styles.total}>Total: {formatInr(cart.total_inr)}</Text>
      </View>

      {!prepared ? (
        <Pressable disabled={busy} style={styles.primaryBtn} onPress={prepare}>
          {busy ? (
            <ActivityIndicator color={Colors.white} />
          ) : (
            <Text style={styles.primaryText}>Review Summary & ETA</Text>
          )}
        </Pressable>
      ) : (
        <View style={styles.confirmBox}>
          <Text style={styles.confirmText}>
            Total {formatInr(prepared.total_inr)} · ETA ~{prepared.eta_minutes} min
          </Text>
          {prepared.requires_second_confirmation && stepOneDone && (
            <Text style={styles.warn}>
              High-value order (&gt; ₹2,000): tap again to give your second confirmation.
            </Text>
          )}
          <Pressable disabled={busy} style={styles.primaryBtn} onPress={confirm}>
            <Text style={styles.primaryText}>
              {prepared.requires_second_confirmation && !stepOneDone
                ? "Step 1: Confirm Order"
                : `Confirm & Place (${formatInr(prepared.total_inr)})`}
            </Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, backgroundColor: Colors.ivory },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: Colors.ivory },
  emptyText: { fontSize: 15, color: Colors.inkMuted },
  heading: { fontSize: 20, fontWeight: "800", color: Colors.ink },
  rowCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.lavenderBorder,
  },
  dish: { fontSize: 14, fontWeight: "700", color: Colors.ink },
  meta: { fontSize: 12, color: Colors.inkMuted, marginTop: 2 },
  qty: { flexDirection: "row", alignItems: "center", gap: 8 },
  qtyBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: Colors.lavender,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyText: { fontWeight: "800", color: Colors.royalPurple, fontSize: 16 },
  qtyVal: { fontWeight: "700", minWidth: 16, textAlign: "center" },
  summary: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 16,
    gap: 4,
    borderWidth: 1,
    borderColor: Colors.lavenderBorder,
  },
  sumLine: { fontSize: 13, color: Colors.inkMuted },
  total: { fontSize: 17, fontWeight: "800", color: Colors.ink, marginTop: 4 },
  confirmBox: {
    backgroundColor: Colors.lavender,
    borderRadius: 18,
    padding: 14,
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.royalPurple,
  },
  confirmText: { fontSize: 13, fontWeight: "700", color: Colors.ink },
  warn: { fontSize: 12, fontWeight: "700", color: Colors.warning },
  primaryBtn: {
    backgroundColor: Colors.royalPurple,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryText: { color: Colors.white, fontSize: 14, fontWeight: "800" },
});
