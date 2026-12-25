import React, { useEffect, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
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
import type { Dish, Restaurant } from "@/lib/types";

export default function RestaurantMenuScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { token, user, setCart } = useAuth();
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    mobileApi
      .getMenu(id, { exclude_allergens: user?.allergens })
      .then((res) => {
        setRestaurant(res.restaurant);
        setDishes(res.dishes);
      })
      .finally(() => setLoading(false));
  }, [id, user?.allergens]);

  const handleAdd = async (dishId: string, replace = false) => {
    if (!token) {
      router.push("/auth");
      return;
    }
    try {
      const updated = await mobileApi.addToCart(token, dishId, 1, replace);
      setCart(updated);
      Alert.alert("Added", "Dish added to your cart.");
    } catch (err) {
      if (err instanceof MobileApiError && err.code === "DIFFERENT_RESTAURANT") {
        Alert.alert(
          "Replace Cart?",
          "Your cart has items from another restaurant. Replace it?",
          [
            { text: "Cancel", style: "cancel" },
            { text: "Replace", onPress: () => void handleAdd(dishId, true) },
          ]
        );
      } else {
        Alert.alert("Blocked", err instanceof MobileApiError ? err.message : "Could not add.");
      }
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
        restaurant ? (
          <View style={styles.hero}>
            <Text style={styles.restName}>{restaurant.name}</Text>
            <Text style={styles.restMeta}>
              {restaurant.id} · {restaurant.cuisine} · {restaurant.city}
            </Text>
            {!restaurant.is_open && (
              <Text style={styles.closed}>Currently closed — orders disabled</Text>
            )}
          </View>
        ) : null
      }
      renderItem={({ item }) => (
        <Pressable
          style={styles.card}
          onPress={() =>
            router.push(`/dish/${item.id}?restaurantId=${encodeURIComponent(item.restaurant_id)}`)
          }
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.dishName}>{item.name}</Text>
            <Text style={styles.dishMeta}>
              {item.id} · {item.veg_type.toUpperCase()}
              {item.jain_friendly ? " · JAIN" : ""} · Spice {item.spice_level}/5
            </Text>
            {item.allergens.length > 0 && (
              <Text style={styles.allergens}>
                Allergens: {item.allergens.map(formatAllergenLabel).join(", ")}
              </Text>
            )}
            <Text style={styles.price}>{formatInr(item.price_inr)}</Text>
          </View>
          <Pressable
            disabled={!restaurant?.is_open}
            style={[styles.addBtn, !restaurant?.is_open && { opacity: 0.4 }]}
            onPress={() => handleAdd(item.id)}
          >
            <Text style={styles.addBtnText}>Add +</Text>
          </Pressable>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ivory },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  list: { padding: 14, gap: 10 },
  hero: {
    backgroundColor: Colors.royalPurple,
    borderRadius: 22,
    padding: 18,
    marginBottom: 6,
    gap: 4,
  },
  restName: { fontSize: 22, fontWeight: "800", color: Colors.white },
  restMeta: { fontSize: 12, color: "#EDE9FE" },
  closed: { marginTop: 6, fontSize: 12, fontWeight: "700", color: Colors.gold },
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
  dishName: { fontSize: 14, fontWeight: "700", color: Colors.ink },
  dishMeta: { fontSize: 11, color: Colors.inkMuted, marginTop: 2 },
  allergens: { fontSize: 11, color: Colors.danger, marginTop: 2 },
  price: { fontSize: 14, fontWeight: "800", color: Colors.ink, marginTop: 4 },
  addBtn: {
    backgroundColor: Colors.royalPurple,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  addBtnText: { color: Colors.white, fontSize: 12, fontWeight: "700" },
});
