"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Compass,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { RestaurantCard } from "@/components/RestaurantCard";
import { CardSkeletonGrid, ErrorBanner } from "@/components/StateViews";
import { useApp } from "@/lib/auth-context";
import { api, ApiError } from "@/lib/api";
import { OFFICIAL_CUISINES, type Restaurant } from "@/types/api";
import { formatAllergenLabel, formatDietLabel } from "@/lib/utils";

export default function HomeDashboardPage() {
  const router = useRouter();
  const { user } = useApp();
  const [query, setQuery] = useState("");
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const city = user?.city || "Bengaluru";

  const loadTrending = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listRestaurants({
        city,
        is_open: true,
        limit: 6,
      });
      setRestaurants(res.items);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to load restaurants."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTrending();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) {
      router.push("/restaurants");
      return;
    }
    router.push(`/restaurants?q=${encodeURIComponent(q)}`);
  };

  return (
    <AppShell>
      <div className="space-y-8">
        {/* Greeting + Safety Profile Summary */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-royal">
              <MapPin className="h-3.5 w-3.5" />
              {city}
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold text-ink sm:text-4xl">
              {user ? `Good to see you, ${user.full_name.split(" ")[0]}!` : "Welcome to Twiggy Genie"}
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              What are you craving today? Search restaurants or ask our AI Genie.
            </p>
          </div>

          {user && (
            <Link
              href="/onboarding"
              className="inline-flex items-center gap-2 self-start rounded-2xl border border-lavender-border bg-white px-4 py-2 text-xs font-semibold text-ink shadow-sm hover:border-purple-royal/50"
            >
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>
                {formatDietLabel(user.diet)}
                {user.allergens.length > 0
                  ? ` · Avoiding ${user.allergens.map(formatAllergenLabel).join(", ")}`
                  : " · No allergens set"}
              </span>
            </Link>
          )}
        </div>

        {/* Search Bar */}
        <form
          onSubmit={handleSearch}
          className="card-elevated flex items-center gap-2 rounded-2xl p-2"
        >
          <Search className="ml-3 h-5 w-5 text-purple-royal" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search restaurants, cuisines, or ask Genie..."
            className="w-full bg-transparent py-2 text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none"
          />
          <button
            type="submit"
            className="btn-primary rounded-xl px-5 py-2.5 text-xs font-semibold"
          >
            Search
          </button>
        </form>

        {/* AI Genie Signature Banner */}
        <div className="bg-genie-banner relative overflow-hidden rounded-[2rem] p-6 text-white shadow-xl shadow-purple-royal/20 sm:p-8">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-gold">
                <Sparkles className="h-3.5 w-3.5" />
                Powered by Gemini + Live MCP Tools
              </span>
              <h2 className="mt-3 font-display text-2xl font-bold sm:text-3xl">
                Try our AI Genie Concierge
              </h2>
              <p className="mt-1.5 text-sm text-white/85">
                Ask for spicy vegetarian food under ₹300, check real-time delivery ETAs,
                build your cart, and confirm safely.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  href="/chat"
                  className="btn-gold inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-sm"
                >
                  Chat Now
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/recommendations"
                  className="inline-flex items-center gap-2 rounded-2xl bg-white/15 px-5 py-2.5 text-sm font-semibold text-white ring-1 ring-white/25 transition hover:bg-white/25"
                >
                  <Compass className="h-4 w-4" />
                  Personalized Picks
                </Link>
              </div>
            </div>
            <img
              src="/images/genie-girl-hero.jpg"
              alt="Twiggy Genie mascot"
              className="hidden h-40 w-40 shrink-0 rounded-full border-4 border-gold/80 object-cover object-top shadow-2xl md:block"
            />
          </div>
        </div>

        {/* Official Cuisine Categories */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-ink">Popular Cuisines</h2>
            <Link
              href="/restaurants"
              className="text-xs font-semibold text-purple-royal hover:underline"
            >
              View all →
            </Link>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {OFFICIAL_CUISINES.map((cuisine) => (
              <Link
                key={cuisine}
                href={`/restaurants?cuisine=${encodeURIComponent(cuisine)}&city=${encodeURIComponent(city)}`}
                className="rounded-2xl border border-lavender-border bg-white px-4 py-2.5 text-sm font-semibold text-ink shadow-sm transition hover:border-purple-royal hover:bg-lavender hover:text-purple-royal"
              >
                {cuisine}
              </Link>
            ))}
          </div>
        </section>

        {/* Live Trending Open Restaurants */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-ink">
                Top Open Restaurants in {city}
              </h2>
              <p className="text-xs text-ink-muted">
                Live catalog data from Supabase PostgreSQL
              </p>
            </div>
            <Link
              href={`/restaurants?city=${encodeURIComponent(city)}`}
              className="text-xs font-semibold text-purple-royal hover:underline"
            >
              Explore all →
            </Link>
          </div>

          {error && <ErrorBanner message={error} onRetry={loadTrending} />}
          {loading ? (
            <CardSkeletonGrid count={6} />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {restaurants.map((r) => (
                <RestaurantCard key={r.id} restaurant={r} />
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
