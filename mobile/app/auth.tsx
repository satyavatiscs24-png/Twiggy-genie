import React, { useState } from "react";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useAuth } from "@/lib/auth";
import { Colors, OFFICIAL_CITIES } from "@/lib/theme";
import { MobileApiError } from "@/lib/api";

export default function AuthScreen() {
  const router = useRouter();
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [city, setCity] = useState<string>("Bengaluru");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    setBusy(true);
    try {
      if (mode === "login") {
        await signIn(email.trim(), password);
        router.replace("/(tabs)/home");
      } else {
        await signUp({
          email: email.trim(),
          password,
          full_name: fullName.trim(),
          city,
        });
        router.replace("/onboarding");
      }
    } catch (err) {
      setError(
        err instanceof MobileApiError
          ? err.message
          : "Unable to connect to Twiggy Genie API."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <Text style={styles.brand}>Twiggy Genie</Text>
          <Text style={styles.tagline}>Cravings, understood. Food, found.</Text>
        </View>

        <View style={styles.card}>
          <View style={styles.tabs}>
            <Pressable
              onPress={() => {
                setMode("login");
                setError(null);
              }}
              style={[styles.tab, mode === "login" && styles.tabActive]}
            >
              <Text style={[styles.tabText, mode === "login" && styles.tabTextActive]}>
                Sign In
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setMode("register");
                setError(null);
              }}
              style={[styles.tab, mode === "register" && styles.tabActive]}
            >
              <Text style={[styles.tabText, mode === "register" && styles.tabTextActive]}>
                Sign Up
              </Text>
            </Pressable>
          </View>

          {error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {mode === "register" && (
            <TextInput
              style={styles.input}
              placeholder="Full Name"
              placeholderTextColor={Colors.inkMuted}
              value={fullName}
              onChangeText={setFullName}
            />
          )}

          <TextInput
            style={styles.input}
            placeholder="Email address"
            placeholderTextColor={Colors.inkMuted}
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />

          <TextInput
            style={styles.input}
            placeholder="Password (min 8 chars)"
            placeholderTextColor={Colors.inkMuted}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          {mode === "register" && (
            <View style={styles.chipRow}>
              {OFFICIAL_CITIES.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => setCity(c)}
                  style={[styles.chip, city === c && styles.chipActive]}
                >
                  <Text style={[styles.chipText, city === c && styles.chipTextActive]}>
                    {c}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}

          <Pressable
            disabled={busy}
            onPress={handleSubmit}
            style={[styles.primaryBtn, busy && { opacity: 0.6 }]}
          >
            {busy ? (
              <ActivityIndicator color={Colors.white} />
            ) : (
              <Text style={styles.primaryBtnText}>
                {mode === "login" ? "Sign In" : "Create Account"}
              </Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.deepPlum },
  scroll: { flexGrow: 1, justifyContent: "center", padding: 20 },
  hero: { alignItems: "center", marginBottom: 24 },
  brand: { fontSize: 32, fontWeight: "800", color: Colors.gold },
  tagline: { fontSize: 14, color: "#E9D5FF", marginTop: 6 },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 28,
    padding: 22,
    gap: 12,
  },
  tabs: {
    flexDirection: "row",
    backgroundColor: Colors.lavender,
    borderRadius: 16,
    padding: 4,
    marginBottom: 6,
  },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: "center" },
  tabActive: { backgroundColor: Colors.white },
  tabText: { fontSize: 14, fontWeight: "600", color: Colors.inkMuted },
  tabTextActive: { color: Colors.royalPurple },
  errorBox: {
    backgroundColor: Colors.dangerBg,
    borderColor: "#FECDD3",
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
  },
  errorText: { color: Colors.danger, fontSize: 12, fontWeight: "600" },
  input: {
    borderWidth: 1,
    borderColor: Colors.lavenderBorder,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: Colors.ink,
    backgroundColor: Colors.ivory,
  },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    borderWidth: 1,
    borderColor: Colors.lavenderBorder,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipActive: { backgroundColor: Colors.royalPurple, borderColor: Colors.royalPurple },
  chipText: { fontSize: 12, color: Colors.inkMuted, fontWeight: "600" },
  chipTextActive: { color: Colors.white },
  primaryBtn: {
    backgroundColor: Colors.royalPurple,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 6,
  },
  primaryBtnText: { color: Colors.white, fontSize: 15, fontWeight: "700" },
});
