import React, { useCallback, useEffect, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useAuth } from "@/lib/auth";
import { mobileApi } from "@/lib/api";
import { Colors, formatInr } from "@/lib/theme";
import type { Order } from "@/lib/types";

const STEPS = [
  { key: "confirmed", label: "Order Confirmed" },
  { key: "preparing", label: "Preparing Your Food" },
  { key: "out_for_delivery", label: "Out for Delivery" },
  { key: "delivered", label: "Delivered" },
] as const;

export default function OrderTrackingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    if (!token || !id) return;
    setLoading(true);
    mobileApi
      .getOrder(token, id)
      .then(setOrder)
      .finally(() => setLoading(false));
  }, [token, id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !order) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={Colors.royalPurple} />
      </View>
    );
  }

  const activeIdx = order
    ? Math.max(
        0,
        STEPS.findIndex((s) => s.key === order.status)
      )
    : 0;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Image source={require("../../assets/delivery-scooter.jpg")} style={styles.img} />
      {order && (
        <View style={styles.card}>
          <Text style={styles.orderNum}>{order.order_number}</Text>
          <Text style={styles.rest}>{order.restaurant_name || order.restaurant_id}</Text>
          <Text style={styles.meta}>
            Total {formatInr(order.total_inr)} · ETA ~{order.eta_minutes} min
          </Text>

          <View style={{ gap: 12, marginTop: 10 }}>
            {STEPS.map((s, idx) => {
              const done = idx <= activeIdx;
              return (
                <View key={s.key} style={styles.stepRow}>
                  <View style={[styles.dot, done && styles.dotActive]} />
                  <Text style={[styles.stepText, done && styles.stepTextActive]}>{s.label}</Text>
                </View>
              );
            })}
          </View>

          <Pressable style={styles.refreshBtn} onPress={load}>
            <Text style={styles.refreshText}>Refresh Status</Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, backgroundColor: Colors.ivory, flexGrow: 1 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  img: { width: "100%", height: 170, borderRadius: 22 },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.lavenderBorder,
    gap: 6,
  },
  orderNum: { fontSize: 12, fontWeight: "800", color: Colors.royalPurple },
  rest: { fontSize: 20, fontWeight: "800", color: Colors.ink },
  meta: { fontSize: 12, color: Colors.inkMuted },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  dot: { width: 14, height: 14, borderRadius: 7, backgroundColor: Colors.lavenderBorder },
  dotActive: { backgroundColor: Colors.royalPurple },
  stepText: { fontSize: 14, fontWeight: "600", color: Colors.inkMuted },
  stepTextActive: { color: Colors.ink, fontWeight: "800" },
  refreshBtn: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: Colors.royalPurple,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: "center",
  },
  refreshText: { color: Colors.royalPurple, fontSize: 13, fontWeight: "700" },
});
