import React from "react";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useAuth } from "@/lib/auth";
import { useTheme, type ThemeMode } from "@/lib/theme-context";
import { formatAllergenLabel } from "@/lib/theme";

const MODES: Array<{ key: ThemeMode; label: string }> = [
  { key: "light", label: "Light" },
  { key: "dark", label: "Dark" },
  { key: "lavender", label: "Lavender" },
  { key: "system", label: "System" },
];

export default function ProfileTab() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { mode, setMode, palette } = useTheme();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.background }}
      contentContainerStyle={styles.root}
    >
      <View
        style={[
          styles.card,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <Text style={[styles.name, { color: palette.ink }]}>
          {user?.full_name || "Guest"}
        </Text>
        <Text style={[styles.email, { color: palette.inkMuted }]}>{user?.email}</Text>
        <Text style={[styles.meta, { color: palette.primary }]}>
          City: {user?.city || "Not set"} · Diet: {user?.diet?.toUpperCase() || "Not set"}
        </Text>
        {user?.allergens && user.allergens.length > 0 && (
          <Text style={[styles.allergy, { color: palette.danger }]}>
            Avoiding: {user.allergens.map(formatAllergenLabel).join(", ")}
          </Text>
        )}
      </View>

      <View
        style={[
          styles.card,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <Text style={[styles.itemText, { color: palette.ink }]}>Appearance & Theme</Text>
        <Text style={[styles.email, { color: palette.inkMuted }]}>
          Saved automatically across app restarts.
        </Text>
        <View style={styles.modeRow}>
          {MODES.map((m) => {
            const active = mode === m.key;
            return (
              <Pressable
                key={m.key}
                onPress={() => setMode(m.key)}
                style={[
                  styles.modeBtn,
                  {
                    backgroundColor: active ? palette.primary : palette.surfaceTint,
                    borderColor: active ? palette.primary : palette.border,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "700",
                    color: active ? "#FFFFFF" : palette.ink,
                  }}
                >
                  {m.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Pressable
        style={[
          styles.item,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
        onPress={() => router.push("/recommendations")}
      >
        <Text style={[styles.itemText, { color: palette.ink }]}>
          AI Recommendations For You →
        </Text>
      </Pressable>
      <Pressable
        style={[
          styles.item,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
        onPress={() => router.push("/onboarding")}
      >
        <Text style={[styles.itemText, { color: palette.ink }]}>
          Edit Dietary & Allergy Preferences →
        </Text>
      </Pressable>
      <Pressable
        style={[
          styles.item,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
        onPress={() => router.push("/cart")}
      >
        <Text style={[styles.itemText, { color: palette.ink }]}>
          View Cart & Checkout →
        </Text>
      </Pressable>
      <Pressable
        style={[
          styles.item,
          { backgroundColor: palette.surface, borderColor: palette.danger },
        ]}
        onPress={async () => {
          await signOut();
          router.replace("/welcome");
        }}
      >
        <Text style={[styles.itemText, { color: palette.danger }]}>Sign Out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { padding: 16, gap: 12 },
  card: {
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    gap: 6,
  },
  name: { fontSize: 20, fontWeight: "800" },
  email: { fontSize: 13 },
  meta: { fontSize: 12, fontWeight: "600", marginTop: 4 },
  allergy: { fontSize: 12, fontWeight: "700" },
  modeRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  modeBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  item: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
  },
  itemText: { fontSize: 14, fontWeight: "700" },
});
