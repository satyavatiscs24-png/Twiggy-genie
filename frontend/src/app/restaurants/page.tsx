"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Scale, Search, SlidersHorizontal, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CompareModal } from "@/components/CompareModal";
import { RestaurantCard } from "@/components/RestaurantCard";
import { CardSkeletonGrid, EmptyState, ErrorBanner } from "@/components/StateViews";
import { api, ApiError } from "@/lib/api";
import { OFFICIAL_CITIES, OFFICIAL_CUISINES, type Restaurant } from "@/types/api";
import { cn } from "@/lib/utils";

function DiscoveryContent() {
  const params = useSearchParams();
  const [query, setQuery] = useState(params.get("q") || "");
  const [city, setCity] = useState(params.get("city") || "");
  const [cuisine, setCuisine] = useState(params.get("cuisine") || "");
  const [onlyOpen, setOnlyOpen] = useState(true);
  const [priceBand, setPriceBand] = useState<string>("");
  const [minRating, setMinRating] = useState<string>("");

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Side-by-side restaurant comparison (up to 3)
  const [compareList, setCompareList] = useState<Restaurant[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const toggleCompare = (rest: Restaurant) => {
    setCompareList((prev) => {
      if (prev.some((x) => x.id === rest.id)) {
        return prev.filter((x) => x.id !== rest.id);
      }
      if (prev.length >= 3) return [...prev.slice(1), rest];
      return [...prev, rest];
    });
  };

  const fetchRestaurants = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listRestaurants({
        city: city || undefined,
        cuisine: cuisine || undefined,
        is_open: onlyOpen ? true : undefined,
        price_band: priceBand ? Number(priceBand) : undefined,
        min_rating: minRating ? Number(minRating) : undefined,
        q: query.trim() || undefined,
        limit: 120,
      });
      setRestaurants(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to load restaurants."
      );
    } finally {
      setLoading(false);
    }
  }, [city, cuisine, onlyOpen, priceBand, minRating, query]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchRestaurants();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchRestaurants]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-ink">
          Discover Restaurants
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Showing {total} official restaurant{total === 1 ? "" : "s"} from live backend catalog
        </p>
      </div>

      {/* Filters Toolbar */}
      <div className="card-elevated space-y-4 rounded-3xl p-4 sm:p-5">
        <div className="flex items-center gap-2 rounded-2xl border border-lavender-border bg-ivory px-3.5 py-2.5 focus-within:border-purple-royal">
          <Search className="h-4 w-4 text-purple-royal" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by restaurant name, cuisine, or city..."
            className="w-full bg-transparent text-sm focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-muted">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters:
          </span>

          <select
            aria-label="Filter by city"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="rounded-xl border border-lavender-border bg-white px-3 py-1.5 text-xs font-semibold text-ink focus:border-purple-royal focus:outline-none"
          >
            <option value="">All Cities</option>
            {OFFICIAL_CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by cuisine"
            value={cuisine}
            onChange={(e) => setCuisine(e.target.value)}
            className="rounded-xl border border-lavender-border bg-white px-3 py-1.5 text-xs font-semibold text-ink focus:border-purple-royal focus:outline-none"
          >
            <option value="">All Cuisines</option>
            {OFFICIAL_CUISINES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by price band"
            value={priceBand}
            onChange={(e) => setPriceBand(e.target.value)}
            className="rounded-xl border border-lavender-border bg-white px-3 py-1.5 text-xs font-semibold text-ink focus:border-purple-royal focus:outline-none"
          >
            <option value="">Any Price</option>
            <option value="1">₹ Budget</option>
            <option value="2">₹₹ Moderate</option>
            <option value="3">₹₹₹ Premium</option>
          </select>

          <select
            aria-label="Filter by rating"
            value={minRating}
            onChange={(e) => setMinRating(e.target.value)}
            className="rounded-xl border border-lavender-border bg-white px-3 py-1.5 text-xs font-semibold text-ink focus:border-purple-royal focus:outline-none"
          >
            <option value="">Any Rating</option>
            <option value="4.0">4.0+ ★</option>
            <option value="4.3">4.3+ ★</option>
            <option value="4.5">4.5+ ★</option>
          </select>

          <button
            type="button"
            onClick={() => setOnlyOpen((v) => !v)}
            className={cn(
              "rounded-xl border px-3 py-1.5 text-xs font-semibold transition",
              onlyOpen
                ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                : "border-lavender-border bg-white text-ink-muted"
            )}
          >
            {onlyOpen ? "✓ Open Now Only" : "Including Closed"}
          </button>

          {(city || cuisine || priceBand || minRating || query || !onlyOpen) && (
            <button
              type="button"
              onClick={() => {
                setCity("");
                setCuisine("");
                setPriceBand("");
                setMinRating("");
                setQuery("");
                setOnlyOpen(true);
              }}
              className="ml-auto text-xs font-semibold text-purple-royal hover:underline"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={fetchRestaurants} />}

      {loading ? (
        <CardSkeletonGrid count={6} />
      ) : restaurants.length === 0 ? (
        <EmptyState
          title="No restaurants match those filters"
          description="Try broadening your search or asking Twiggy Genie for smart alternatives."
          actionHref="/chat"
          actionLabel="Ask Genie AI"
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {restaurants.map((r) => (
            <RestaurantCard
              key={r.id}
              restaurant={r}
              compareSelected={compareList.some((x) => x.id === r.id)}
              onToggleCompare={toggleCompare}
            />
          ))}
        </div>
      )}

      {/* Floating Restaurant Comparison Tray */}
      {compareList.length > 0 && (
        <div className="fixed inset-x-0 bottom-20 z-30 flex justify-center px-4 lg:bottom-6">
          <div className="card-elevated flex items-center gap-3 rounded-2xl border-purple-royal/40 px-4 py-3 shadow-2xl">
            <Scale className="h-4 w-4 text-purple-royal" />
            <span className="text-xs font-bold text-ink">
              {compareList.length} selected for comparison
            </span>
            <button
              type="button"
              disabled={compareList.length < 2}
              onClick={() => setCompareOpen(true)}
              className="btn-primary rounded-xl px-4 py-1.5 text-xs font-bold"
            >
              Compare ({compareList.length})
            </button>
            <button
              type="button"
              onClick={() => setCompareList([])}
              aria-label="Clear comparison"
              className="rounded-lg p-1 text-ink-muted hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {compareOpen && compareList.length >= 2 && (
        <CompareModal
          restaurants={compareList}
          onRemove={(id) =>
            setCompareList((prev) => {
              const next = prev.filter((x) => x.id !== id);
              if (next.length < 2) setCompareOpen(false);
              return next;
            })
          }
          onClose={() => setCompareOpen(false)}
        />
      )}
    </div>
  );
}

export default function RestaurantsPage() {
  return (
    <AppShell>
      <Suspense fallback={<CardSkeletonGrid count={6} />}>
        <DiscoveryContent />
      </Suspense>
    </AppShell>
  );
}
