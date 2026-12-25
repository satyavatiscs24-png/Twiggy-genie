import React from "react";
import { useRouter } from "expo-router";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors } from "@/lib/theme";

const PILLARS = [
  { title: "AI Genie Chat", desc: "Real Gemini tool calling over Streamable HTTP MCP." },
  { title: "Allergy-Safe", desc: "Hard server-side blocking for allergens & diets." },
  { title: "Verified Menus", desc: "120 official restaurants & 3,000 real dishes." },
  { title: "Safe Checkout", desc: "Explicit confirmation & double-check over ₹2,000." },
];

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.brandRow}>
          <Image
            source={require("../assets/genie-girl-hero.jpg")}
            style={styles.logo}
          />
          <Text style={styles.brand}>
            Twiggy <Text style={{ color: Colors.gold }}>Genie</Text>
          </Text>
        </View>

        <View style={styles.heroCard}>
          <Image
            source={require("../assets/hero-biryani.jpg")}
            style={styles.heroImg}
            resizeMode="cover"
          />
          <View style={styles.heroOverlay}>
            <Text style={styles.eyebrow}>CHAT • DISCOVER • ORDER SAFELY</Text>
            <Text style={styles.headline}>
              Cravings, understood.{"\n"}
              <Text style={{ color: Colors.gold }}>Food, found.</Text>
            </Text>
          </View>
        </View>

        <View style={styles.grid}>
          {PILLARS.map((item) => (
            <View key={item.title} style={styles.pillar}>
              <Text style={styles.pillarTitle}>{item.title}</Text>
              <Text style={styles.pillarDesc}>{item.desc}</Text>
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          <Pressable
            style={styles.goldBtn}
            onPress={() => router.push("/auth?mode=register")}
          >
            <Text style={styles.goldBtnText}>Get Started →</Text>
          </Pressable>
          <Pressable style={styles.outlineBtn} onPress={() => router.push("/auth")}>
            <Text style={styles.outlineBtnText}>I already have an account</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.deepPlum },
  scroll: { padding: 20, gap: 18, flexGrow: 1, justifyContent: "space-between" },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  logo: { width: 40, height: 40, borderRadius: 12 },
  brand: { fontSize: 22, fontWeight: "800", color: Colors.white },
  heroCard: {
    borderRadius: 28,
    overflow: "hidden",
    backgroundColor: "#24143E",
    borderWidth: 1,
    borderColor: "rgba(245,189,79,0.28)",
  },
  heroImg: { width: "100%", height: 220 },
  heroOverlay: { padding: 18, gap: 6 },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.4, color: Colors.gold },
  headline: { fontSize: 28, fontWeight: "800", lineHeight: 34, color: Colors.white },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  pillar: {
    width: "48%",
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 18,
    padding: 13,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    gap: 3,
  },
  pillarTitle: { fontSize: 13, fontWeight: "800", color: Colors.gold },
  pillarDesc: { fontSize: 11, color: "#E9D5FF", lineHeight: 15 },
  actions: { gap: 10, marginTop: 4 },
  goldBtn: {
    backgroundColor: Colors.gold,
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: "center",
  },
  goldBtnText: { fontSize: 15, fontWeight: "800", color: Colors.deepPlum },
  outlineBtn: {
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
  },
  outlineBtnText: { fontSize: 14, fontWeight: "700", color: Colors.white },
});
