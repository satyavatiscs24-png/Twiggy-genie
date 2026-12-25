import React from "react";
import { Redirect } from "expo-router";
import { ActivityIndicator, Image, Text, View } from "react-native";
import { useAuth } from "@/lib/auth";
import { Colors } from "@/lib/theme";

export default function IndexScreen() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: Colors.deepPlum,
          gap: 14,
        }}
      >
        <Image
          source={require("../assets/genie-girl-hero.jpg")}
          style={{ width: 112, height: 112, borderRadius: 56, borderWidth: 3, borderColor: Colors.gold }}
        />
        <Text style={{ fontSize: 26, fontWeight: "800", color: Colors.gold }}>
          Twiggy Genie
        </Text>
        <ActivityIndicator size="small" color={Colors.gold} />
      </View>
    );
  }
  return <Redirect href={user ? "/(tabs)/home" : "/welcome"} />;
}
