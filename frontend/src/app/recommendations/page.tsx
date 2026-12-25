"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Clock, Loader2, Plus, ShieldCheck, Sparkles, Star } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AllergenBadges, JainBadge, SpiceBadge, VegIndicator } from "@/components/DietBadge";
import { EmptyState, ErrorBanner } from "@/components/StateViews";
import { useApp } from "@/lib/auth-context";
import { api, ApiError } from "@/lib/api";
import { dishPhoto } from "@/lib/dish-images";
import type { Dish } from "@/types/api";
import { formatAllergenLabel, formatDietLabel, formatInr } from "@/lib/utils";

export default function RecommendationsPage() {
  const { user, addToCart } = useApp();
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadRecommendations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const vegType =
        user?.diet === "veg" || user?.diet === "jain"
          ? "veg"
          : user?.diet === "egg"
          ? "egg"
          : undefined;

      const list = await api.searchDishes({
        city: user?.city || undefined,
        veg_type: vegType,
        jain_friendly: user?.diet === "jain" ? true : undefined,
        max_spice_level:
          user?.preferred_spice_level !== null && user?.preferred_spice_level !== undefined
            ? user.preferred_spice_level
            : undefined,
        max_price_inr: user?.budget_inr || undefined,
        exclude_allergens: user?.allergens?.length ? user.allergens : undefined,
        only_open: true,
        limit: 18,
      });
      setDishes(list);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to load recommendations."
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadRecommendations();
  }, [loadRecommendations]);

  const handleAdd = async (dishId: string) => {
    setAddingId(dishId);
    setNotice(null);
    try {
      await addToCart(dishId, 1);
      setAddedId(dishId);
      setTimeout(() => setAddedId(null), 1500);
    } catch (err) {
      setNotice(
        err instanceof ApiError ? err.message : "Sign in to add items to your cart."
      );
    } finally {
      setAddingId(null);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-lavender px-3 py-1 text-xs font-semibold text-purple-royal">
              <Sparkles className="h-3.5 w-3.5" />
              Tailored from live catalog
            </span>
            <h1 className="mt-2 font-display text-3xl font-bold text-ink">
              Recommended for You
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Open restaurants only, ranked by rating and strictly filtered by your safety profile.
            </p>
          </div>
          <Link
            href="/onboarding"
            className="inline-flex items-center gap-1.5 self-start rounded-xl border border-lavender-border bg-white px-4 py-2 text-xs font-semibold text-purple-royal hover:bg-lavender"
          >
            <ShieldCheck className="h-4 w-4" />
            Adjust Preferences
          </Link>
        </div>

        {user && (
          <div className="flex flex-wrap gap-2 rounded-2xl border border-lavender-border bg-white p-3.5 text-xs font-semibold text-ink-muted">
            <span className="rounded-full bg-lavender px-3 py-1 text-purple-royal">
              City: {user.city || "All"}
            </span>
            <span className="rounded-full bg-lavender px-3 py-1 text-purple-royal">
              Diet: {formatDietLabel(user.diet)}
            </span>
            {user.allergens.map((a) => (
              <span
                key={a}
                className="rounded-full bg-rose-50 px-3 py-1 text-rose-700 ring-1 ring-rose-200"
              >
                No {formatAllergenLabel(a)}
              </span>
            ))}
            {user.budget_inr && (
              <span className="rounded-full bg-amber-50 px-3 py-1 text-amber-800">
                Max {formatInr(user.budget_inr)}
              </span>
            )}
          </div>
        )}

        {notice && <ErrorBanner message={notice} />}
        {error && <ErrorBanner message={error} onRetry={loadRecommendations} />}

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-44 animate-pulse rounded-3xl bg-lavender" />
            ))}
          </div>
        ) : dishes.length === 0 ? (
          <EmptyState
            title="No exact matches for your current filters"
            description="Adjust your spice/budget ceiling or ask Twiggy Genie to suggest smart alternatives."
            actionHref="/chat"
            actionLabel="Ask Genie for Ideas"
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {dishes.map((dish) => {
              const isAdding = addingId === dish.id;
              const isAdded = addedId === dish.id;
              return (
                <div
                  key={dish.id}
                  className="card-elevated card-elevated-hover flex flex-col justify-between gap-4 rounded-3xl p-5"
                >
                  <div className="flex items-start gap-3.5">
                    <img
                      src={dishPhoto(dish.name)}
                      alt={dish.name}
                      loading="lazy"
                      className="h-20 w-20 shrink-0 rounded-2xl object-cover shadow-md ring-1 ring-border-subtle"
                    />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <VegIndicator vegType={dish.veg_type} />
                            <Link
                              href={`/restaurants/${dish.restaurant_id}`}
                              className="font-mono text-[11px] font-semibold text-purple-royal hover:underline"
                            >
                              {dish.restaurant_id}
                            </Link>
                            {dish.jain_friendly && <JainBadge />}
                          </div>
                          <h3 className="mt-1 truncate text-base font-bold text-ink">{dish.name}</h3>
                        </div>
                        <span className="shrink-0 text-base font-extrabold text-ink">
                          {formatInr(dish.price_inr)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="inline-flex items-center gap-0.5 font-bold text-amber-600">
                          <Star className="h-3.5 w-3.5 fill-gold text-gold" />
                          {Number(dish.rating).toFixed(1)}
                        </span>
                        <SpiceBadge level={dish.spice_level} />
                        <span className="inline-flex items-center gap-1 text-ink-muted">
                          <Clock className="h-3 w-3" />
                          {dish.prep_minutes}m
                        </span>
                      </div>

                      <AllergenBadges
                        allergens={dish.allergens}
                        userAllergens={user?.allergens || []}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-lavender-border/70 pt-3">
                    <Link
                      href={`/restaurants/${dish.restaurant_id}`}
                      className="text-xs font-semibold text-ink-muted hover:text-purple-royal"
                    >
                      View Menu
                    </Link>
                    <button
                      type="button"
                      disabled={isAdding}
                      onClick={() => handleAdd(dish.id)}
                      className="btn-primary inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold"
                    >
                      {isAdding ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : isAdded ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" />
                      )}
                      {isAdded ? "Added" : "Add"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
