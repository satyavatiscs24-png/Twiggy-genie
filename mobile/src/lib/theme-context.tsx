import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useColorScheme } from "react-native";
import * as SecureStore from "expo-secure-store";

export type ThemeMode = "light" | "dark" | "lavender" | "system";
export type ResolvedTheme = "light" | "dark" | "lavender";

export interface ThemePalette {
  mode: ResolvedTheme;
  background: string;
  surface: string;
  surfaceTint: string;
  border: string;
  ink: string;
  inkMuted: string;
  primary: string;
  primaryViolet: string;
  gold: string;
  deepPlum: string;
  success: string;
  successBg: string;
  danger: string;
  dangerBg: string;
  warning: string;
  warningBg: string;
}

export const PALETTES: Record<ResolvedTheme, ThemePalette> = {
  light: {
    mode: "light",
    background: "#FAF8F5",
    surface: "#FFFFFF",
    surfaceTint: "#F0EBFF",
    border: "#E4DBF6",
    ink: "#171322",
    inkMuted: "#5F5572",
    primary: "#6D28D9",
    primaryViolet: "#7C3AED",
    gold: "#F5BD4F",
    deepPlum: "#171322",
    success: "#059669",
    successBg: "#ECFDF5",
    danger: "#E11D48",
    dangerBg: "#FFF1F2",
    warning: "#B45309",
    warningBg: "#FFFBEB",
  },
  dark: {
    mode: "dark",
    background: "#0F0A1A",
    surface: "#1B132D",
    surfaceTint: "#2B1E48",
    border: "#38285D",
    ink: "#F4F0FF",
    inkMuted: "#B8ADD4",
    primary: "#8B5CF6",
    primaryViolet: "#A78BFA",
    gold: "#F6C96C",
    deepPlum: "#0C0716",
    success: "#34D399",
    successBg: "#122B24",
    danger: "#FB7185",
    dangerBg: "#311521",
    warning: "#FCD34D",
    warningBg: "#302512",
  },
  lavender: {
    mode: "lavender",
    background: "#ECE5FF",
    surface: "#FFFDF9",
    surfaceTint: "#E2D6FF",
    border: "#D1C0FA",
    ink: "#261645",
    inkMuted: "#5E4C85",
    primary: "#6D28D9",
    primaryViolet: "#7C3AED",
    gold: "#EAB340",
    deepPlum: "#241242",
    success: "#059669",
    successBg: "#ECFDF5",
    danger: "#E11D48",
    dangerBg: "#FFF1F2",
    warning: "#B45309",
    warningBg: "#FFFBEB",
  },
};

const THEME_KEY = "twiggy_genie_mobile_theme";

interface ThemeContextValue {
  mode: ThemeMode;
  resolved: ResolvedTheme;
  palette: ThemePalette;
  setMode: (next: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>("light");

  useEffect(() => {
    SecureStore.getItemAsync(THEME_KEY)
      .then((saved) => {
        if (
          saved === "light" ||
          saved === "dark" ||
          saved === "lavender" ||
          saved === "system"
        ) {
          setModeState(saved);
        }
      })
      .catch(() => {});
  }, []);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    SecureStore.setItemAsync(THEME_KEY, next).catch(() => {});
  }, []);

  const resolved: ResolvedTheme =
    mode === "system" ? (systemScheme === "dark" ? "dark" : "light") : mode;

  return (
    <ThemeContext.Provider
      value={{ mode, resolved, palette: PALETTES[resolved], setMode }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
