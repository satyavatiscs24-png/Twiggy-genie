"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Clock,
  Loader2,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AllergenBadges, JainBadge, SpiceBadge, VegIndicator } from "@/components/DietBadge";
import { EmptyState, ErrorBanner } from "@/components/StateViews";
import { useApp } from "@/lib/auth-context";
import { api, ApiError } from "@/lib/api";
import { dishPhoto } from "@/lib/dish-images";
import {
  ALL_ALLERGENS,
  type Dish,
  type EtaResponse,
  type Restaurant,
} from "@/types/api";
import {
  CITY_DEFAULT_COORDS,
  cn,
  cuisinePhoto,
  formatAllergenLabel,
  formatInr,
  formatPriceBand,
} from "@/lib/utils";

export default function RestaurantMenuPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, addToCart } = useApp();

  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [eta, setEta] = useState<EtaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [q, setQ] = useState("");
  const [vegType, setVegType] = useState("");
  const [jainOnly, setJainOnly] = useState(false);
  const [maxSpice, setMaxSpice] = useState<string>("");
  const [maxPrice, setMaxPrice] = useState<string>("");
  const [excludeAllergens, setExcludeAllergens] = useState<string[]>([]);

  // Cart interaction states
  const [addingId, setAddingId] = useState<string | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);
  const [cartNotice, setCartNotice] = useState<{ type: "error" | "ok"; message: string } | null>(null);
  const [swapPending, setSwapPending] = useState<string | null>(null);

  useEffect(() => {
    if (user?.allergens?.length) {
      setExcludeAllergens(user.allergens);
    }
  }, [user]);

  const loadMenu = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getMenu(id, {
        veg_type: vegType || undefined,
        jain_friendly: jainOnly ? true : undefined,
        max_spice_level: maxSpice !== "" ? Number(maxSpice) : undefined,
        max_price_inr: maxPrice ? Number(maxPrice) : undefined,
        exclude_allergens: excludeAllergens.length ? excludeAllergens : undefined,
        q: q.trim() || undefined,
      });
      setRestaurant(res.restaurant);
      setDishes(res.dishes);

      const cityCoords =
        CITY_DEFAULT_COORDS[res.restaurant.city] || CITY_DEFAULT_COORDS.Bengaluru;
      try {
        const etaRes = await api.getEta(id, {
          user_lat: cityCoords.lat,
          user_lng: cityCoords.lng,
        });
        setEta(etaRes);
      } catch {
        setEta(null);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load restaurant menu.");
    } finally {
      setLoading(false);
    }
  }, [id, vegType, jainOnly, maxSpice, maxPrice, excludeAllergens, q]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadMenu();
    }, 150);
    return () => clearTimeout(t);
  }, [loadMenu]);

  const handleAdd = async (dishId: string, replaceExisting = false) => {
    if (!user) {
      router.push("/auth");
      return;
    }
    setAddingId(dishId);
    setCartNotice(null);
    try {
      await addToCart(dishId, 1, { replaceExistingRestaurant: replaceExisting });
      setAddedId(dishId);
      setSwapPending(null);
      setCartNotice({ type: "ok", message: "Added to your cart!" });
      setTimeout(() => setAddedId(null), 1500);
    } catch (err) {
      if (err instanceof ApiError && err.code === "DIFFERENT_RESTAURANT") {
        setSwapPending(dishId);
      } else {
        setCartNotice({
          type: "error",
          message: err instanceof ApiError ? err.message : "Could not add dish to cart.",
        });
      }
    } finally {
      setAddingId(null);
    }
  };

  const toggleAllergenFilter = (a: string) => {
    setExcludeAllergens((prev) =>
      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]
    );
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <Link
          href="/restaurants"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-muted hover:text-purple-royal"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Restaurants
        </Link>

        {error && <ErrorBanner message={error} onRetry={loadMenu} />}

        {/* Restaurant Hero */}
        {restaurant && (
          <div className="relative overflow-hidden rounded-[2rem] text-white shadow-xl">
            <img
              src={cuisinePhoto(restaurant.cuisine)}
              alt={restaurant.name}
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#171322]/95 via-[#24143e]/80 to-[#171322]/60" />
            <div className="relative flex flex-col justify-between gap-4 p-6 sm:p-8 md:flex-row md:items-end">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-black/30 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
                    {restaurant.id} · {restaurant.cuisine}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-bold",
                      restaurant.is_open ? "bg-emerald-500 text-white" : "bg-rose-600 text-white"
                    )}
                  >
                    {restaurant.is_open ? "Open for Orders" : "Currently Closed"}
                  </span>
                </div>
                <h1 className="mt-3 font-display text-3xl font-bold sm:text-4xl">
                  {restaurant.name}
                </h1>
                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-white/90 sm:text-sm">
                  <span className="inline-flex items-center gap-1 font-bold">
                    <Star className="h-4 w-4 fill-gold text-gold" />
                    {Number(restaurant.rating).toFixed(1)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-4 w-4 text-gold" />
                    {restaurant.city}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-4 w-4 text-gold" />
                    {restaurant.open_hours}
                  </span>
                  <span>{formatPriceBand(restaurant.price_band)}</span>
                  {eta && (
                    <span className="rounded-full bg-white/15 px-3 py-0.5 text-xs font-semibold">
                      Est. Delivery ~{eta.eta_minutes} min
                    </span>
                  )}
                </div>
              </div>

              <Link
                href={`/chat?q=${encodeURIComponent(`Check menu for ${restaurant.id} and recommend safe dishes`)}`}
                className="btn-gold inline-flex shrink-0 items-center gap-2 self-start rounded-2xl px-5 py-2.5 text-xs md:self-auto"
              >
                <Sparkles className="h-4 w-4" />
                Ask Genie about this menu
              </Link>
            </div>
          </div>
        )}

        {/* Closed Restaurant Safety Banner */}
        {restaurant && !restaurant.is_open && (
          <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="font-bold">This restaurant is currently closed</p>
              <p className="text-xs text-rose-700">
                You can browse the menu, but orders are blocked by the Commerce API until it reopens.
              </p>
            </div>
          </div>
        )}

        {/* Cart Notice / Restaurant Swap Modal */}
        {cartNotice && (
          <div
            className={cn(
              "rounded-2xl border px-4 py-3 text-sm font-medium",
              cartNotice.type === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-800"
            )}
          >
            {cartNotice.message}
          </div>
        )}

        {swapPending && (
          <div className="card-elevated flex flex-col justify-between gap-3 rounded-2xl border-amber-300 bg-amber-50 p-4 sm:flex-row sm:items-center">
            <p className="text-sm font-medium text-amber-900">
              Your cart has items from another restaurant. Replace your cart to add this dish?
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSwapPending(null)}
                className="rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900"
              >
                Keep Current Cart
              </button>
              <button
                type="button"
                onClick={() => handleAdd(swapPending, true)}
                className="btn-primary rounded-xl px-4 py-1.5 text-xs font-semibold"
              >
                Replace Cart
              </button>
            </div>
          </div>
        )}

        {/* Menu Filters */}
        <div className="card-elevated space-y-3 rounded-3xl p-4 sm:p-5">
          <div className="flex flex-col gap-3 md:flex-row">
            <div className="flex flex-1 items-center gap-2 rounded-2xl border border-lavender-border bg-ivory px-3.5 py-2">
              <Search className="h-4 w-4 text-purple-royal" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search dishes..."
                className="w-full bg-transparent text-sm focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={vegType}
                onChange={(e) => setVegType(e.target.value)}
                className="rounded-xl border border-lavender-border bg-white px-3 py-2 text-xs font-semibold focus:border-purple-royal focus:outline-none"
              >
                <option value="">All Diets</option>
                <option value="veg">Veg Only</option>
                <option value="egg">Egg Only</option>
                <option value="nonveg">Non-Veg Only</option>
              </select>

              <select
                value={maxSpice}
                onChange={(e) => setMaxSpice(e.target.value)}
                className="rounded-xl border border-lavender-border bg-white px-3 py-2 text-xs font-semibold focus:border-purple-royal focus:outline-none"
              >
                <option value="">Any Spice</option>
                <option value="0">0 — No Spice</option>
                <option value="2">≤ 2 Mild</option>
                <option value="3">≤ 3 Medium</option>
                <option value="4">≤ 4 Spicy</option>
              </select>

              <input
                type="number"
                min={50}
                placeholder="Max ₹"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                className="w-24 rounded-xl border border-lavender-border bg-white px-3 py-2 text-xs font-semibold focus:border-purple-royal focus:outline-none"
              />

              <button
                type="button"
                onClick={() => setJainOnly((v) => !v)}
                className={cn(
                  "rounded-xl border px-3 py-2 text-xs font-semibold transition",
                  jainOnly
                    ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                    : "border-lavender-border bg-white text-ink-muted"
                )}
              >
                {jainOnly ? "✓ Jain Friendly" : "Jain Friendly"}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold text-ink-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-purple-royal" />
              Exclude Allergens:
            </span>
            {ALL_ALLERGENS.map((a) => {
              const active = excludeAllergens.includes(a);
              return (
                <button
                  key={a}
                  type="button"
                  onClick={() => toggleAllergenFilter(a)}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[11px] font-semibold transition",
                    active
                      ? "bg-rose-100 text-rose-800 ring-1 ring-rose-300"
                      : "bg-lavender/60 text-ink-muted hover:bg-lavender"
                  )}
                >
                  {active ? "✕ " : ""}
                  {formatAllergenLabel(a)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Dish List */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-36 animate-pulse rounded-3xl bg-lavender" />
            ))}
          </div>
        ) : dishes.length === 0 ? (
          <EmptyState
            title="No dishes match your filters"
            description="Relax a filter or ask Genie AI for safe alternatives from another open restaurant."
            actionHref="/chat"
            actionLabel="Ask Genie AI"
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {dishes.map((dish) => {
              const isAdding = addingId === dish.id;
              const isAdded = addedId === dish.id;
              return (
                <div
                  key={dish.id}
                  className="card-elevated flex flex-col justify-between gap-4 rounded-3xl p-5"
                >
                  <div className="flex items-start gap-4">
                    <img
                      src={dishPhoto(dish.name, restaurant?.cuisine)}
                      alt={dish.name}
                      loading="lazy"
                      className="h-24 w-24 shrink-0 rounded-2xl object-cover shadow-md ring-1 ring-border-subtle sm:h-28 sm:w-28"
                    />
                    <div className="min-w-0 flex-1 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <VegIndicator vegType={dish.veg_type} />
                            <span className="font-mono text-[10px] font-semibold text-ink-muted">
                              {dish.id}
                            </span>
                            {dish.jain_friendly && <JainBadge />}
                          </div>
                          <h3 className="mt-1 truncate text-base font-bold text-ink">{dish.name}</h3>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-base font-extrabold text-ink">
                            {formatInr(dish.price_inr)}
                          </p>
                          <p className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-600">
                            <Star className="h-3 w-3 fill-gold text-gold" />
                            {Number(dish.rating).toFixed(1)}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <SpiceBadge level={dish.spice_level} />
                        <span className="inline-flex items-center gap-1 rounded-full bg-lavender/70 px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                          <Clock className="h-3 w-3" />
                          {dish.prep_minutes} min prep
                        </span>
                      </div>

                      <AllergenBadges
                        allergens={dish.allergens}
                        userAllergens={user?.allergens || []}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end border-t border-lavender-border/70 pt-3">
                    <button
                      type="button"
                      disabled={!restaurant?.is_open || isAdding}
                      onClick={() => handleAdd(dish.id)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition",
                        isAdded
                          ? "bg-emerald-600 text-white"
                          : "btn-primary"
                      )}
                    >
                      {isAdding ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : isAdded ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" />
                      )}
                      {isAdded ? "Added" : restaurant?.is_open ? "Add to Cart" : "Closed"}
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
