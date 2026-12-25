"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Minus, Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AllergenBadges, VegIndicator } from "@/components/DietBadge";
import { EmptyState, ErrorBanner, RequireAuth } from "@/components/StateViews";
import { useApp } from "@/lib/auth-context";
import { api, ApiError } from "@/lib/api";
import { dishPhoto } from "@/lib/dish-images";
import { formatInr } from "@/lib/utils";

function CartContent() {
  const { token, user, cart, setCartState } = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleQty = async (itemId: string, qty: number) => {
    if (!token) return;
    setBusy(itemId);
    setError(null);
    try {
      const next =
        qty <= 0
          ? await api.removeCartItem(token, itemId)
          : await api.updateCartItem(token, itemId, qty);
      setCartState(next);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not update cart.");
    } finally {
      setBusy(null);
    }
  };

  const handleClear = async () => {
    if (!token) return;
    setBusy("clear");
    setError(null);
    try {
      const next = await api.clearCart(token);
      setCartState(next);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not clear cart.");
    } finally {
      setBusy(null);
    }
  };

  if (!cart || cart.items.length === 0) {
    return (
      <EmptyState
        title="Your cart is empty"
        description="Explore open restaurants or ask Twiggy Genie to craft an allergy-safe meal for you."
        actionHref="/restaurants"
        actionLabel="Browse Restaurants"
      />
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-ink">Your Cart</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Ordering from{" "}
            <Link
              href={`/restaurants/${cart.restaurant_id}`}
              className="font-semibold text-purple-royal hover:underline"
            >
              {cart.restaurant_name}
            </Link>{" "}
            ({cart.item_count} item{cart.item_count === 1 ? "" : "s"})
          </p>
        </div>
        <button
          type="button"
          disabled={busy === "clear"}
          onClick={handleClear}
          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Clear Cart
        </button>
      </div>

      {error && <ErrorBanner message={error} />}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          {cart.items.map((item) => (
            <div
              key={item.id}
              className="card-elevated flex flex-col justify-between gap-3 rounded-3xl p-4 sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-3.5">
                <img
                  src={dishPhoto(item.dish_name)}
                  alt={item.dish_name}
                  loading="lazy"
                  className="h-16 w-16 shrink-0 rounded-2xl object-cover shadow-sm ring-1 ring-border-subtle"
                />
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <VegIndicator vegType={item.veg_type} />
                    <h3 className="text-sm font-bold text-ink">{item.dish_name}</h3>
                  </div>
                  <p className="text-xs text-ink-muted">
                    {formatInr(item.unit_price_inr)} each · {item.prep_minutes} min prep
                  </p>
                  <AllergenBadges
                    allergens={item.allergens}
                    userAllergens={user?.allergens || []}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 sm:justify-end">
                <div className="flex items-center gap-1.5 rounded-xl bg-lavender/60 px-1.5 py-1">
                  <button
                    type="button"
                    disabled={busy === item.id}
                    onClick={() => handleQty(item.id, item.quantity - 1)}
                    aria-label="Decrease quantity"
                    className="rounded-lg bg-white p-1.5 text-purple-royal shadow-sm"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-6 text-center text-sm font-bold">{item.quantity}</span>
                  <button
                    type="button"
                    disabled={busy === item.id}
                    onClick={() => handleQty(item.id, item.quantity + 1)}
                    aria-label="Increase quantity"
                    className="rounded-lg bg-white p-1.5 text-purple-royal shadow-sm"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                <span className="min-w-[64px] text-right text-sm font-extrabold text-ink">
                  {formatInr(item.line_total_inr)}
                </span>
              </div>
            </div>
          ))}
        </div>

        <aside className="card-elevated h-fit space-y-4 rounded-3xl p-6 lg:col-span-5">
          <h2 className="text-base font-bold text-ink">Order Summary</h2>
          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between text-ink-muted">
              <span>Subtotal</span>
              <span className="font-semibold text-ink">{formatInr(cart.subtotal_inr)}</span>
            </div>
            <div className="flex justify-between text-ink-muted">
              <span>Delivery Fee</span>
              <span className="font-semibold text-ink">{formatInr(cart.delivery_fee_inr)}</span>
            </div>
            <div className="flex justify-between border-t border-lavender-border pt-3 text-base font-extrabold text-ink">
              <span>Total</span>
              <span>{formatInr(cart.total_inr)}</span>
            </div>
          </div>

          {cart.total_inr > 2000 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900">
              High-value safety rule: orders above ₹2,000 require a second explicit
              confirmation during checkout.
            </div>
          )}

          <Link
            href="/checkout"
            className="btn-primary flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-bold"
          >
            Proceed to Checkout
            <ArrowRight className="h-4 w-4" />
          </Link>
          <p className="text-center text-[11px] text-ink-muted">
            All prices and validations are computed authoritatively by FastAPI.
          </p>
        </aside>
      </div>
    </div>
  );
}

export default function CartPage() {
  return (
    <AppShell>
      <RequireAuth>
        <CartContent />
      </RequireAuth>
    </AppShell>
  );
}
