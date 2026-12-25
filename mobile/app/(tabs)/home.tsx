import React, { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme-context";
import { mobileApi } from "@/lib/api";
import { Colors } from "@/lib/theme";
import type { Restaurant } from "@/lib/types";

export default function HomeTab() {
  const router = useRouter();
  const { user, cart } = useAuth();
  const { palette } = useTheme();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    mobileApi
      .listRestaurants({ city: user?.city || "Bengaluru", is_open: true, limit: 10 })
      .then((res) => setRestaurants(res.items))
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load restaurants"))
      .finally(() => setLoading(false));
  }, [user?.city]);

  return (
    <FlatList
      style={[styles.root, { backgroundColor: palette.background }]}
      contentContainerStyle={styles.content}
      data={restaurants}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={
        <View style={styles.header}>
          <View style={styles.greetRow}>
            <View>
              <Text style={[styles.city, { color: palette.primary }]}>
                {user?.city || "Bengaluru"}
              </Text>
              <Text style={[styles.greeting, { color: palette.ink }]}>
                Hi, {user?.full_name?.split(" ")[0] || "Foodie"}!
              </Text>
            </View>
            <Pressable
              style={[styles.cartPill, { backgroundColor: palette.surfaceTint }]}
              onPress={() => router.push("/cart")}
            >
              <Text style={[styles.cartPillText, { color: palette.primary }]}>
                Cart ({cart?.item_count ?? 0})
              </Text>
            </Pressable>
          </View>

          <Pressable
            style={[styles.genieBanner, { flexDirection: "row", alignItems: "center", gap: 12 }]}
            onPress={() => router.push("/(tabs)/chat")}
          >
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={styles.bannerTitle}>Try our AI Genie</Text>
              <Text style={styles.bannerSub}>
                Gemini + live MCP tools with hard allergy guardrails.
              </Text>
              <View style={styles.bannerBtn}>
                <Text style={styles.bannerBtnText}>Chat Now →</Text>
              </View>
            </View>
            <Image
              source={require("../../assets/genie-girl-hero.jpg")}
              style={{ width: 88, height: 88, borderRadius: 44, borderWidth: 2, borderColor: Colors.gold }}
            />
          </Pressable>

          <Text style={[styles.sectionTitle, { color: palette.ink }]}>Open Restaurants</Text>
          {loading && <ActivityIndicator color={palette.primary} style={{ marginVertical: 20 }} />}
          {error && <Text style={[styles.errorText, { color: palette.danger }]}>{error}</Text>}
        </View>
      }
      renderItem={({ item }) => (
        <Pressable
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
          onPress={() => router.push(`/restaurant/${item.id}`)}
        >
          <View style={styles.cardTop}>
            <Text style={[styles.cardId, { color: palette.primary }]}>{item.id}</Text>
            <Text style={styles.rating}>★ {Number(item.rating).toFixed(1)}</Text>
          </View>
          <Text style={[styles.cardName, { color: palette.ink }]}>{item.name}</Text>
          <Text style={[styles.cardMeta, { color: palette.inkMuted }]}>
            {item.cuisine} · {item.open_hours}
          </Text>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ivory },
  content: { padding: 16, gap: 12 },
  header: { gap: 14, marginBottom: 6 },
  greetRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  city: { fontSize: 12, fontWeight: "700", color: Colors.royalPurple },
  greeting: { fontSize: 24, fontWeight: "800", color: Colors.ink },
  cartPill: {
    backgroundColor: Colors.lavender,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  cartPillText: { fontSize: 12, fontWeight: "700", color: Colors.royalPurple },
  genieBanner: {
    backgroundColor: Colors.royalPurple,
    borderRadius: 24,
    padding: 20,
    gap: 6,
  },
  bannerTitle: { fontSize: 20, fontWeight: "800", color: Colors.white },
  bannerSub: { fontSize: 13, color: "#EDE9FE" },
  bannerBtn: {
    marginTop: 8,
    alignSelf: "flex-start",
    backgroundColor: Colors.gold,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  bannerBtnText: { fontSize: 12, fontWeight: "800", color: Colors.ink },
  sectionTitle: { fontSize: 16, fontWeight: "800", color: Colors.ink },
  errorText: { color: Colors.danger, fontSize: 12 },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.lavenderBorder,
    gap: 4,
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between" },
  cardId: { fontSize: 11, fontWeight: "700", color: Colors.royalPurple },
  rating: { fontSize: 12, fontWeight: "800", color: "#B45309" },
  cardName: { fontSize: 16, fontWeight: "700", color: Colors.ink },
  cardMeta: { fontSize: 12, color: Colors.inkMuted },
});
