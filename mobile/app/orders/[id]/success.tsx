import React, { useEffect, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useAuth } from "@/lib/auth";
import { mobileApi } from "@/lib/api";
import { Colors, formatInr } from "@/lib/theme";
import type { Order } from "@/lib/types";

export default function OrderSuccessScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { token } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (!token || !id) return;
    mobileApi.getOrder(token, id).then(setOrder).catch(() => {});
  }, [token, id]);

  return (
    <View style={styles.root}>
      <View style={styles.card}>
        <Image
          source={require("../../../assets/genie-girl-hero.jpg")}
          style={{ width: 88, height: 88, borderRadius: 44, borderWidth: 3, borderColor: Colors.gold }}
        />
        <Text style={styles.title}>Order Placed Successfully!</Text>
        <Image
          source={require("../../../assets/delivery-scooter.jpg")}
          style={styles.img}
        />
        {order ? (
          <>
            <Text style={styles.orderNum}>Order ID: {order.order_number}</Text>
            <Text style={styles.meta}>
              {order.restaurant_name || order.restaurant_id} · {formatInr(order.total_inr)} · ETA ~
              {order.eta_minutes} min
            </Text>
          </>
        ) : (
          <ActivityIndicator color={Colors.royalPurple} />
        )}
        <Pressable
          style={styles.primaryBtn}
          onPress={() => router.replace(`/orders/${id}`)}
        >
          <Text style={styles.primaryText}>Track Order Live</Text>
        </Pressable>
        <Pressable
          style={styles.secondaryBtn}
          onPress={() => router.replace("/(tabs)/home")}
        >
          <Text style={styles.secondaryText}>Back to Home</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ivory, justifyContent: "center", padding: 20 },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 28,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.lavenderBorder,
    gap: 10,
  },
  check: {
    width: 60,
    height: 60,
    lineHeight: 60,
    textAlign: "center",
    borderRadius: 30,
    backgroundColor: Colors.successBg,
    color: Colors.success,
    fontSize: 30,
    fontWeight: "900",
  },
  title: { fontSize: 22, fontWeight: "800", color: Colors.ink, textAlign: "center" },
  img: { width: "100%", height: 170, borderRadius: 20, marginVertical: 6 },
  orderNum: { fontSize: 13, fontWeight: "800", color: Colors.royalPurple },
  meta: { fontSize: 12, color: Colors.inkMuted, textAlign: "center" },
  primaryBtn: {
    marginTop: 6,
    width: "100%",
    backgroundColor: Colors.royalPurple,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryText: { color: Colors.white, fontSize: 14, fontWeight: "800" },
  secondaryBtn: { paddingVertical: 8 },
  secondaryText: { color: Colors.royalPurple, fontSize: 13, fontWeight: "700" },
});
