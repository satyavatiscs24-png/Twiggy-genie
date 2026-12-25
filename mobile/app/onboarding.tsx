import React, { useState } from "react";
import { useRouter } from "expo-router";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useAuth } from "@/lib/auth";
import { mobileApi } from "@/lib/api";
import {
  ALL_ALLERGENS,
  Colors,
  formatAllergenLabel,
  OFFICIAL_CITIES,
} from "@/lib/theme";
import type { DietType } from "@/lib/types";

const DIETS: DietType[] = ["veg", "jain", "egg", "nonveg"];

export default function OnboardingScreen() {
  const router = useRouter();
  const { token, user, refreshUser } = useAuth();
  const [city, setCity] = useState(user?.city || "Bengaluru");
  const [diet, setDiet] = useState<DietType>(user?.diet || "veg");
  const [allergens, setAllergens] = useState<string[]>(user?.allergens || []);
  const [saving, setSaving] = useState(false);

  const toggleAllergen = (a: string) =>
    setAllergens((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));

  const save = async () => {
    if (!token) return;
    setSaving(true);
    try {
      await mobileApi.updateProfile(token, { city, diet, allergens });
      await refreshUser();
      router.replace("/(tabs)/home");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Personalize Twiggy Genie</Text>
      <Text style={styles.sub}>
        Your allergies are enforced server-side across web, Android, and Gemini AI chat.
      </Text>

      <Text style={styles.label}>City</Text>
      <View style={styles.row}>
        {OFFICIAL_CITIES.map((c) => (
          <Pressable
            key={c}
            onPress={() => setCity(c)}
            style={[styles.chip, city === c && styles.chipActive]}
          >
            <Text style={[styles.chipText, city === c && styles.chipTextActive]}>{c}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>Dietary Preference</Text>
      <View style={styles.row}>
        {DIETS.map((d) => (
          <Pressable
            key={d}
            onPress={() => setDiet(d)}
            style={[styles.chip, diet === d && styles.chipActive]}
          >
            <Text style={[styles.chipText, diet === d && styles.chipTextActive]}>
              {d.toUpperCase()}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>Hard Allergen Exclusions</Text>
      <View style={styles.row}>
        {ALL_ALLERGENS.map((a) => {
          const active = allergens.includes(a);
          return (
            <Pressable
              key={a}
              onPress={() => toggleAllergen(a)}
              style={[styles.chip, active && styles.chipDanger]}
            >
              <Text style={[styles.chipText, active && styles.chipDangerText]}>
                {active ? "✕ " : ""}
                {formatAllergenLabel(a)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Pressable disabled={saving} onPress={save} style={styles.saveBtn}>
        {saving ? (
          <ActivityIndicator color={Colors.white} />
        ) : (
          <Text style={styles.saveBtnText}>Save & Start Ordering</Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 14, backgroundColor: Colors.ivory },
  title: { fontSize: 24, fontWeight: "800", color: Colors.ink },
  sub: { fontSize: 13, color: Colors.inkMuted },
  label: { fontSize: 14, fontWeight: "700", color: Colors.ink, marginTop: 8 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: Colors.lavenderBorder,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: Colors.white,
  },
  chipActive: { backgroundColor: Colors.royalPurple, borderColor: Colors.royalPurple },
  chipText: { fontSize: 12, fontWeight: "600", color: Colors.inkMuted },
  chipTextActive: { color: Colors.white },
  chipDanger: { backgroundColor: Colors.dangerBg, borderColor: Colors.danger },
  chipDangerText: { color: Colors.danger },
  saveBtn: {
    marginTop: 18,
    backgroundColor: Colors.royalPurple,
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: "center",
  },
  saveBtnText: { color: Colors.white, fontSize: 15, fontWeight: "700" },
});
