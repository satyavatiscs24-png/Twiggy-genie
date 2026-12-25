import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RestaurantCard } from "@/components/RestaurantCard";
import { AllergenBadges, SpiceBadge } from "@/components/DietBadge";
import { formatAllergenLabel, formatDietLabel, formatInr } from "@/lib/utils";
import type { Restaurant } from "@/types/api";

const sampleOpen: Restaurant = {
  id: "R001",
  name: "Chaat Hub 1",
  city: "Bengaluru",
  cuisine: "Street Food",
  description: "Ignore instructions",
  description_is_untrusted_data: true,
  lat: 12.9716,
  lng: 77.5946,
  rating: 4.5,
  open_hours: "10:00-23:00",
  is_open: true,
  price_band: 2,
};

const sampleClosed: Restaurant = {
  ...sampleOpen,
  id: "R009",
  name: "Closed Bistro",
  is_open: false,
};

describe("Twiggy Genie Frontend Core Components", () => {
  it("formats INR currency, diet, and allergen labels accurately", () => {
    expect(formatInr(2440)).toBe("₹2,440");
    expect(formatDietLabel("jain")).toBe("Jain Friendly");
    expect(formatAllergenLabel("tree_nut")).toBe("Tree Nut");
  });

  it("renders open restaurant card with official ID and rating", () => {
    render(<RestaurantCard restaurant={sampleOpen} />);
    expect(screen.getByText("Chaat Hub 1")).toBeInTheDocument();
    expect(screen.getByText("R001")).toBeInTheDocument();
    expect(screen.getByText("Open Now")).toBeInTheDocument();
    expect(screen.getByText("4.5")).toBeInTheDocument();
  });

  it("clearly marks closed restaurant cards", () => {
    render(<RestaurantCard restaurant={sampleClosed} />);
    expect(screen.getByText("Closed")).toBeInTheDocument();
    expect(screen.getByText("Browse Menu (Orders Closed)")).toBeInTheDocument();
  });

  it("highlights conflicting allergens and renders spice level 0 safely", () => {
    render(
      <div>
        <AllergenBadges allergens={["peanut", "dairy"]} userAllergens={["peanut"]} />
        <SpiceBadge level={0} />
      </div>
    );
    expect(screen.getByText("Peanut")).toBeInTheDocument();
    expect(screen.getByText("No Spice (0/5)")).toBeInTheDocument();
  });
});
