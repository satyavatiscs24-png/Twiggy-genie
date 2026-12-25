import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useAuth } from "@/lib/auth";
import { mobileApi, MobileApiError } from "@/lib/api";
import { Colors, formatAllergenLabel, formatInr } from "@/lib/theme";
import type { Dish } from "@/lib/types";

export default function RecommendationsScreen() {
  const router = useRouter();
  const { user, token, setCart } = useAuth();
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const vegType =
        user?.diet === "veg" || user?.diet === "jain"
          ? "veg"
          : user?.diet === "egg"
          ? "egg"
          : undefined;
      const list = await mobileApi.searchDishes({
        city: user?.city || undefined,
        veg_type: vegType,
        jain_friendly: user?.diet === "jain" ? true : undefined,
        max_spice_level: user?.preferred_spice_level ?? undefined,
        max_price_inr: user?.budget_inr ?? undefined,
        exclude_allergens: user?.allergens?.length ? user.allergens : undefined,
        only_open: true,
        limit: 20,
      });
      setDishes(list);
    } catch (e) {
      setError(e instanceof MobileApiError ? e.message : "Failed to load recommendations.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAdd = async (dishId: string) => {
    if (!token) {
      router.push("/auth");
      return;
    }
    try {
      setCart(await mobileApi.addToCart(token, dishId, 1));
      Alert.alert("Added", "Dish added to your cart.");
    } catch (err) {
      Alert.alert("Blocked", err instanceof MobileApiError ? err.message : "Could not add.");
    }
  };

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
      data={dishes}
      keyExtractor={(d) => d.id}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.title}>Recommended for You</Text>
          <Text style={styles.sub}>
            Open restaurants only · Filtered by {user?.diet?.toUpperCase() || "ALL"} diet
            {user?.allergens?.length
              ? ` · Avoiding ${user.allergens.map(formatAllergenLabel).join(", ")}`
              : ""}
          </Text>
          {error && <Text style={styles.err}>{error}</Text>}
        </View>
      }
      renderItem={({ item }) => (
        <Pressable
          style={styles.card}
          onPress={() =>
            router.push(`/dish/${item.id}?restaurantId=${encodeURIComponent(item.restaurant_id)}`)
          }
        >
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={styles.name}>{item.name}</Text>
            <Text style={styles.meta}>
              {item.restaurant_id} · {item.veg_type.toUpperCase()} · Spice {item.spice_level}/5 ·{" "}
              {item.prep_minutes}m
            </Text>
            <Text style={styles.price}>{formatInr(item.price_inr)}</Text>
          </View>
          <Pressable style={styles.addBtn} onPress={() => handleAdd(item.id)}>
            <Text style={styles.addText}>Add +</Text>
          </Pressable>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ivory },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  list: { padding: 16, gap: 10 },
  header: { marginBottom: 6, gap: 4 },
  title: { fontSize: 22, fontWeight: "800", color: Colors.ink },
  sub: { fontSize: 12, color: Colors.inkMuted },
  err: { fontSize: 12, color: Colors.danger },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.white,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.lavenderBorder,
    gap: 10,
  },
  name: { fontSize: 14, fontWeight: "700", color: Colors.ink },
  meta: { fontSize: 11, color: Colors.inkMuted },
  price: { fontSize: 14, fontWeight: "800", color: Colors.royalPurple },
  addBtn: {
    backgroundColor: Colors.royalPurple,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  addText: { color: Colors.white, fontSize: 12, fontWeight: "700" },
});
