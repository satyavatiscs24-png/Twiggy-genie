export const Colors = {
  royalPurple: "#6D28D9",
  violet: "#7C3AED",
  deepPlum: "#171322",
  gold: "#F5BD4F",
  ivory: "#FAF8F5",
  lavender: "#F0EBFF",
  lavenderBorder: "#E1D5FF",
  white: "#FFFFFF",
  ink: "#171322",
  inkMuted: "#5E5470",
  success: "#059669",
  successBg: "#ECFDF5",
  danger: "#E11D48",
  dangerBg: "#FFF1F2",
  warning: "#B45309",
  warningBg: "#FFFBEB",
} as const;

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function formatAllergenLabel(allergen: string): string {
  return allergen.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export const OFFICIAL_CITIES = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Chennai",
  "Pune",
] as const;

export const ALL_ALLERGENS = [
  "dairy",
  "egg",
  "gluten",
  "peanut",
  "shellfish",
  "soy",
  "tree_nut",
] as const;

export const CITY_DEFAULT_COORDS: Record<string, { lat: number; lng: number }> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Delhi: { lat: 28.6139, lng: 77.209 },
  Hyderabad: { lat: 17.385, lng: 78.4867 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
  Pune: { lat: 18.5204, lng: 73.8567 },
};
