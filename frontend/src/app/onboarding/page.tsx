"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Flame, Loader2, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ErrorBanner, RequireAuth } from "@/components/StateViews";
import { useApp } from "@/lib/auth-context";
import { api, ApiError } from "@/lib/api";
import {
  ALL_ALLERGENS,
  OFFICIAL_CITIES,
  OFFICIAL_CUISINES,
  type DietType,
  type KnownAllergen,
} from "@/types/api";
import { cn, formatAllergenLabel, formatSpiceLevel } from "@/lib/utils";

const DIET_OPTIONS: Array<{ value: DietType; label: string; desc: string }> = [
  { value: "veg", label: "Vegetarian", desc: "Strictly plant & dairy" },
  { value: "jain", label: "Jain Friendly", desc: "Veg + Jain compliant" },
  { value: "egg", label: "Eggetarian", desc: "Veg & egg dishes" },
  { value: "nonveg", label: "Non-Veg", desc: "All cuisines & proteins" },
];

function OnboardingContent() {
  const router = useRouter();
  const { user, token, refreshUser } = useApp();

  const [city, setCity] = useState<string>("Bengaluru");
  const [diet, setDiet] = useState<DietType | null>("veg");
  const [allergens, setAllergens] = useState<KnownAllergen[]>([]);
  const [cuisines, setCuisines] = useState<string[]>([]);
  const [spiceLevel, setSpiceLevel] = useState<number>(3);
  const [budget, setBudget] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    if (user.city) setCity(user.city);
    if (user.diet) setDiet(user.diet);
    if (user.allergens) setAllergens(user.allergens);
    if (user.favorite_cuisines) setCuisines(user.favorite_cuisines);
    if (user.preferred_spice_level !== null) setSpiceLevel(user.preferred_spice_level);
    if (user.budget_inr) setBudget(String(user.budget_inr));
  }, [user]);

  const toggleAllergen = (a: KnownAllergen) => {
    setAllergens((prev) =>
      prev.includes(a) ? prev.filter((item) => item !== a) : [...prev, a]
    );
  };

  const toggleCuisine = (c: string) => {
    setCuisines((prev) =>
      prev.includes(c) ? prev.filter((item) => item !== c) : [...prev, c]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError(null);
    setSaving(true);
    try {
      await api.updateProfile(token, {
        city,
        diet,
        allergens,
        favorite_cuisines: cuisines,
        preferred_spice_level: spiceLevel,
        budget_inr: budget ? Number(budget) : null,
      });
      await refreshUser();
      router.push("/home");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not save your preferences."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <div className="card-elevated rounded-[2rem] p-6 sm:p-9">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-lavender px-3 py-1 text-xs font-semibold text-purple-royal">
            <ShieldCheck className="h-3.5 w-3.5" />
            Enforced server-side across Web & AI Chat
          </span>
          <h1 className="mt-4 font-display text-3xl font-bold text-ink">
            Tell us your preferences
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Twiggy Genie treats your allergies as hard restrictions and tailors every
            recommendation to your taste.
          </p>
        </div>

        <form onSubmit={handleSave} className="mt-8 space-y-7">
          {error && <ErrorBanner message={error} />}

          {/* City */}
          <div>
            <label className="mb-2.5 block text-sm font-bold text-ink">City</label>
            <div className="flex flex-wrap gap-2">
              {OFFICIAL_CITIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCity(c)}
                  className={cn(
                    "rounded-full border px-4 py-2 text-xs font-semibold transition",
                    city === c
                      ? "border-purple-royal bg-purple-royal text-white shadow-sm"
                      : "border-lavender-border bg-white text-ink-muted hover:border-purple-royal/50"
                  )}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          {/* Dietary Preference */}
          <div>
            <label className="mb-2.5 block text-sm font-bold text-ink">
              Dietary Preference
            </label>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {DIET_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDiet(opt.value)}
                  className={cn(
                    "rounded-2xl border p-3 text-left transition",
                    diet === opt.value
                      ? "border-purple-royal bg-lavender text-purple-royal ring-1 ring-purple-royal"
                      : "border-lavender-border bg-white text-ink hover:bg-lavender/40"
                  )}
                >
                  <p className="text-sm font-bold">{opt.label}</p>
                  <p className="mt-0.5 text-[11px] text-ink-muted">{opt.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Hard Allergens */}
          <div>
            <label className="mb-1 block text-sm font-bold text-ink">
              Allergies (Hard Restrictions)
            </label>
            <p className="mb-2.5 text-xs text-ink-muted">
              Selected allergens are strictly blocked when adding items or searching via Genie AI.
            </p>
            <div className="flex flex-wrap gap-2">
              {ALL_ALLERGENS.map((a) => {
                const selected = allergens.includes(a);
                return (
                  <button
                    key={a}
                    type="button"
                    onClick={() => toggleAllergen(a)}
                    className={cn(
                      "rounded-full border px-4 py-2 text-xs font-semibold transition",
                      selected
                        ? "border-rose-500 bg-rose-50 text-rose-700 ring-1 ring-rose-400"
                        : "border-lavender-border bg-white text-ink-muted hover:border-purple-royal/50"
                    )}
                  >
                    {selected ? "✕ " : ""}
                    {formatAllergenLabel(a)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Favorite Cuisines */}
          <div>
            <label className="mb-2.5 block text-sm font-bold text-ink">
              Favorite Cuisines
            </label>
            <div className="flex flex-wrap gap-2">
              {OFFICIAL_CUISINES.map((c) => {
                const selected = cuisines.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => toggleCuisine(c)}
                    className={cn(
                      "rounded-full border px-4 py-2 text-xs font-semibold transition",
                      selected
                        ? "border-purple-royal bg-lavender text-purple-royal ring-1 ring-purple-royal/50"
                        : "border-lavender-border bg-white text-ink-muted hover:border-purple-royal/50"
                    )}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Spice & Budget */}
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <label className="mb-2 flex items-center justify-between text-sm font-bold text-ink">
                <span className="inline-flex items-center gap-1.5">
                  <Flame className="h-4 w-4 text-purple-royal" />
                  Preferred Spice
                </span>
                <span className="text-xs font-semibold text-purple-royal">
                  {formatSpiceLevel(spiceLevel)} ({spiceLevel}/5)
                </span>
              </label>
              <input
                type="range"
                min={0}
                max={5}
                step={1}
                value={spiceLevel}
                onChange={(e) => setSpiceLevel(Number(e.target.value))}
                className="w-full accent-[#6D28D9]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-bold text-ink">
                Default Budget Ceiling (₹)
              </label>
              <input
                type="number"
                min={50}
                max={50000}
                placeholder="Optional (e.g., 500)"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className="w-full rounded-2xl border border-lavender-border bg-white px-4 py-2.5 text-sm focus:border-purple-royal focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="btn-primary flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-semibold"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Preferences & Continue
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <AppShell>
      <RequireAuth>
        <OnboardingContent />
      </RequireAuth>
    </AppShell>
  );
}
