import React, { useEffect, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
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
import { Colors, formatAllergenLabel, formatInr } from "@/lib/theme";
import type { Dish, Restaurant } from "@/lib/types";

export default function DishDetailScreen() {
  const { id, restaurantId } = useLocalSearchParams<{ id: string; restaurantId: string }>();
  const router = useRouter();
  const { token, setCart } = useAuth();
  const [dish, setDish] = useState<Dish | null>(null);
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id || !restaurantId) return;
    mobileApi.getMenu(restaurantId).then((res) => {
      setRestaurant(res.restaurant);
      setDish(res.dishes.find((d) => d.id === id) || null);
    });
  }, [id, restaurantId]);

  const handleAdd = async () => {
    if (!token || !dish) {
      router.push("/auth");
      return;
    }
    setBusy(true);
    try {
      setCart(await mobileApi.addToCart(token, dish.id, qty));
      Alert.alert("Added to Cart", `${qty}× ${dish.name}`);
      router.push("/cart");
    } catch (err) {
      Alert.alert("Blocked", err instanceof MobileApiError ? err.message : "Could not add.");
    } finally {
      setBusy(false);
    }
  };

  if (!dish) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={Colors.royalPurple} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.badge}>
          {dish.id} · {dish.veg_type.toUpperCase()}
          {dish.jain_friendly ? " · JAIN" : ""}
        </Text>
        <Text style={styles.name}>{dish.name}</Text>
        <Text style={styles.rest}>
          {restaurant?.name || dish.restaurant_id} · {restaurant?.city}
        </Text>
        <Text style={styles.price}>{formatInr(dish.price_inr)}</Text>

        <View style={styles.infoRow}>
          <Text style={styles.infoChip}>Spice {dish.spice_level}/5</Text>
          <Text style={styles.infoChip}>Prep {dish.prep_minutes} min</Text>
          <Text style={styles.infoChip}>★ {Number(dish.rating).toFixed(1)}</Text>
        </View>

        <Text style={styles.label}>Allergens</Text>
        <Text style={styles.allergens}>
          {dish.allergens.length > 0
            ? dish.allergens.map(formatAllergenLabel).join(", ")
            : "No listed allergens"}
        </Text>

        <View style={styles.qtyRow}>
          <Pressable
            style={styles.qtyBtn}
            onPress={() => setQty((q) => Math.max(1, q - 1))}
          >
            <Text style={styles.qtyText}>-</Text>
          </Pressable>
          <Text style={styles.qtyVal}>{qty}</Text>
          <Pressable
            style={styles.qtyBtn}
            onPress={() => setQty((q) => Math.min(25, q + 1))}
          >
            <Text style={styles.qtyText}>+</Text>
          </Pressable>
        </View>

        <Pressable
          disabled={!restaurant?.is_open || busy}
          style={[styles.addBtn, !restaurant?.is_open && { opacity: 0.4 }]}
          onPress={handleAdd}
        >
          <Text style={styles.addBtnText}>
            {restaurant?.is_open
              ? `Add ${qty} to Cart · ${formatInr(dish.price_inr * qty)}`
              : "Restaurant Closed"}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 18, backgroundColor: Colors.ivory, flexGrow: 1 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.lavenderBorder,
    gap: 10,
  },
  badge: { fontSize: 11, fontWeight: "800", color: Colors.royalPurple },
  name: { fontSize: 22, fontWeight: "800", color: Colors.ink },
  rest: { fontSize: 13, color: Colors.inkMuted },
  price: { fontSize: 24, fontWeight: "800", color: Colors.royalPurple },
  infoRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  infoChip: {
    backgroundColor: Colors.lavender,
    color: Colors.royalPurple,
    fontSize: 12,
    fontWeight: "700",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  label: { fontSize: 13, fontWeight: "700", color: Colors.ink, marginTop: 6 },
  allergens: { fontSize: 13, color: Colors.danger, fontWeight: "600" },
  qtyRow: { flexDirection: "row", alignItems: "center", gap: 16, marginTop: 10 },
  qtyBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: Colors.lavender,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyText: { fontSize: 20, fontWeight: "800", color: Colors.royalPurple },
  qtyVal: { fontSize: 18, fontWeight: "800", color: Colors.ink },
  addBtn: {
    marginTop: 10,
    backgroundColor: Colors.royalPurple,
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: "center",
  },
  addBtnText: { color: Colors.white, fontSize: 14, fontWeight: "800" },
});
