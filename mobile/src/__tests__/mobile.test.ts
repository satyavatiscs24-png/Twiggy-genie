import { describe, expect, it } from "vitest";
import {
  ALL_ALLERGENS,
  CITY_DEFAULT_COORDS,
  formatAllergenLabel,
  formatInr,
  OFFICIAL_CITIES,
} from "../lib/theme";

describe("Twiggy Genie Mobile Shared Helpers", () => {
  it("formats INR values accurately", () => {
    expect(formatInr(343)).toBe("₹343");
    expect(formatInr(2440)).toBe("₹2,440");
  });

  it("formats allergen labels cleanly", () => {
    expect(formatAllergenLabel("tree_nut")).toBe("Tree Nut");
    expect(formatAllergenLabel("peanut")).toBe("Peanut");
  });

  it("covers all 6 official cities and 7 allergens", () => {
    expect(OFFICIAL_CITIES.length).toBe(6);
    expect(ALL_ALLERGENS.length).toBe(7);
    for (const city of OFFICIAL_CITIES) {
      expect(CITY_DEFAULT_COORDS[city]).toBeDefined();
    }
  });
});
