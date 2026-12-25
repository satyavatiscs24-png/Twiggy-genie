import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatPriceBand(band: number): string {
  return "₹".repeat(Math.max(1, Math.min(4, band)));
}

export function formatAllergenLabel(allergen: string): string {
  return allergen
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function formatDietLabel(diet: string | null | undefined): string {
  switch (diet) {
    case "veg":
      return "Vegetarian";
    case "egg":
      return "Eggetarian";
    case "nonveg":
      return "Non-Veg";
    case "jain":
      return "Jain Friendly";
    default:
      return "Not set";
  }
}

export function formatOrderStatus(status: string): string {
  switch (status.toLowerCase()) {
    case "placed":
    case "confirmed":
      return "Order Placed";
    case "accepted":
      return "Accepted by Restaurant";
    case "preparing":
      return "Preparing Your Food";
    case "out_for_delivery":
      return "Out for Delivery";
    case "delivered":
      return "Delivered";
    case "cancelled":
      return "Cancelled";
    default:
      return status;
  }
}

export function formatSpiceLevel(level: number): string {
  if (level <= 0) return "No Spice";
  if (level === 1) return "Very Mild";
  if (level === 2) return "Mild";
  if (level === 3) return "Medium";
  if (level === 4) return "Spicy";
  return "Fiery";
}

export function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export const CITY_DEFAULT_COORDS: Record<string, { lat: number; lng: number }> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Delhi: { lat: 28.6139, lng: 77.209 },
  Hyderabad: { lat: 17.385, lng: 78.4867 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
  Pune: { lat: 18.5204, lng: 73.8567 },
};

export function cuisineAccentGradient(cuisine: string): string {
  const key = cuisine.toLowerCase();
  if (key.includes("biryani")) return "from-[#3b155f] via-[#6d28d9] to-[#b45309]";
  if (key.includes("north")) return "from-[#451a03] via-[#92400e] to-[#6d28d9]";
  if (key.includes("south")) return "from-[#14532d] via-[#15803d] to-[#f5bd4f]";
  if (key.includes("street")) return "from-[#4c1d95] via-[#7c3aed] to-[#db2777]";
  if (key.includes("chinese")) return "from-[#450a0a] via-[#991b1b] to-[#d97706]";
  if (key.includes("healthy")) return "from-[#064e3b] via-[#047857] to-[#7c3aed]";
  if (key.includes("seafood")) return "from-[#0c4a6e] via-[#0369a1] to-[#6d28d9]";
  if (key.includes("dessert")) return "from-[#500724] via-[#9d174d] to-[#f5bd4f]";
  return "from-[#24143e] via-[#6d28d9] to-[#7c3aed]";
}

export function cuisinePhoto(cuisine: string): string {
  const key = cuisine.toLowerCase();
  if (key.includes("south")) return "/images/dishes/idli-sambar.jpg";
  if (key.includes("street") || key.includes("chaat")) return "/images/dishes/chaat.jpg";
  if (key.includes("chinese")) return "/images/dishes/chinese.jpg";
  if (key.includes("healthy")) return "/images/dishes/healthy.jpg";
  if (key.includes("dessert")) return "/images/dishes/desserts.jpg";
  if (key.includes("biryani") || key.includes("hyderabadi")) return "/images/hero-biryani.jpg";
  return "/images/food-north-indian.jpg";
}
