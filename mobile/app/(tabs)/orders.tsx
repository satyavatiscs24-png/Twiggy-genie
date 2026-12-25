import React, { useCallback, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useAuth } from "@/lib/auth";
import { mobileApi } from "@/lib/api";
import { Colors, formatInr } from "@/lib/theme";
import type { Order } from "@/lib/types";

export default function OrdersTab() {
  const router = useRouter();
  const { token } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      if (!token) return;
      setLoading(true);
      mobileApi
        .listOrders(token)
        .then(setOrders)
        .finally(() => setLoading(false));
    }, [token])
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={Colors.royalPurple} />
      </View>
    );
  }

  return (
    <FlatList
      style={styles.root}
      contentContainerStyle={styles.list}
      data={orders}
      keyExtractor={(o) => o.id}
      ListEmptyComponent={
        <Text style={styles.empty}>No orders yet. Ask Genie AI to discover meals!</Text>
      }
      renderItem={({ item }) => (
        <Pressable
          style={styles.card}
          onPress={() => router.push(`/orders/${item.id}`)}
        >
          <View style={styles.row}>
            <Text style={styles.name}>{item.restaurant_name || item.restaurant_id}</Text>
            <Text style={styles.status}>{item.status.toUpperCase()}</Text>
          </View>
          <Text style={styles.meta}>
            {item.order_number} · {formatInr(item.total_inr)} · ETA ~{item.eta_minutes} min
          </Text>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ivory },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  list: { padding: 16, gap: 10 },
  empty: { textAlign: "center", color: Colors.inkMuted, marginTop: 40 },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.lavenderBorder,
    gap: 4,
  },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  name: { fontSize: 15, fontWeight: "700", color: Colors.ink },
  status: {
    fontSize: 10,
    fontWeight: "800",
    color: Colors.royalPurple,
    backgroundColor: Colors.lavender,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  meta: { fontSize: 12, color: Colors.inkMuted },
});
