import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { mobileApi } from "@/lib/api";
import { Colors } from "@/lib/theme";
import type { Restaurant } from "@/lib/types";

export default function DiscoverTab() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [onlyOpen, setOnlyOpen] = useState(true);
  const [items, setItems] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await mobileApi.listRestaurants({
        q: query.trim() || undefined,
        is_open: onlyOpen ? true : undefined,
        limit: 50,
      });
      setItems(res.items);
    } finally {
      setLoading(false);
    }
  }, [query, onlyOpen]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 250);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <View style={styles.root}>
      <View style={styles.toolbar}>
        <TextInput
          style={styles.search}
          placeholder="Search restaurants or cuisines..."
          placeholderTextColor={Colors.inkMuted}
          value={query}
          onChangeText={setQuery}
        />
        <Pressable
          style={[styles.toggle, onlyOpen && styles.toggleActive]}
          onPress={() => setOnlyOpen((v) => !v)}
        >
          <Text style={[styles.toggleText, onlyOpen && styles.toggleTextActive]}>
            {onlyOpen ? "Open Only" : "All"}
          </Text>
        </Pressable>
      </View>

      {loading ? (
        <ActivityIndicator color={Colors.royalPurple} style={{ marginTop: 30 }} />
      ) : (
        <FlatList
          contentContainerStyle={styles.list}
          data={items}
          keyExtractor={(r) => r.id}
          renderItem={({ item }) => (
            <Pressable
              style={styles.card}
              onPress={() => router.push(`/restaurant/${item.id}`)}
            >
              <View style={styles.row}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={[styles.badge, !item.is_open && styles.badgeClosed]}>
                  {item.is_open ? "Open" : "Closed"}
                </Text>
              </View>
              <Text style={styles.meta}>
                {item.id} · {item.city} · {item.cuisine} · ★ {Number(item.rating).toFixed(1)}
              </Text>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.ivory },
  toolbar: { flexDirection: "row", padding: 14, gap: 8, alignItems: "center" },
  search: {
    flex: 1,
    backgroundColor: Colors.white,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: Colors.lavenderBorder,
    fontSize: 13,
  },
  toggle: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.lavenderBorder,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: Colors.white,
  },
  toggleActive: { backgroundColor: Colors.successBg, borderColor: Colors.success },
  toggleText: { fontSize: 12, fontWeight: "700", color: Colors.inkMuted },
  toggleTextActive: { color: Colors.success },
  list: { paddingHorizontal: 14, paddingBottom: 24, gap: 10 },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: Colors.lavenderBorder,
    gap: 4,
  },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  name: { fontSize: 15, fontWeight: "700", color: Colors.ink, flex: 1 },
  badge: {
    backgroundColor: Colors.successBg,
    color: Colors.success,
    fontSize: 11,
    fontWeight: "700",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeClosed: { backgroundColor: Colors.dangerBg, color: Colors.danger },
  meta: { fontSize: 12, color: Colors.inkMuted },
});
