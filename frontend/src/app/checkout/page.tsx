"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Loader2,
  MapPin,
  Plus,
  ShieldCheck,
  Trash2,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EmptyState, ErrorBanner, RequireAuth } from "@/components/StateViews";
import { useApp } from "@/lib/auth-context";
import { api, ApiError } from "@/lib/api";
import { OFFICIAL_CITIES, type Address, type OrderPrepareResponse } from "@/types/api";
import { CITY_DEFAULT_COORDS, cn, formatInr } from "@/lib/utils";

function CheckoutContent() {
  const router = useRouter();
  const { token, user, cart, refreshCart } = useApp();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [showNewAddr, setShowNewAddr] = useState(false);
  const [newLabel, setNewLabel] = useState("Home");
  const [newCity, setNewCity] = useState(user?.city || "Bengaluru");
  const [newLine, setNewLine] = useState("");

  const [paymentMethod, setPaymentMethod] = useState<"upi" | "card" | "wallet" | "cod">("upi");
  const [prepared, setPrepared] = useState<OrderPrepareResponse | null>(null);
  const [explicitChecked, setExplicitChecked] = useState(false);
  const [secondConfirmChecked, setSecondConfirmChecked] = useState(false);

  const [savingAddr, setSavingAddr] = useState(false);
  const [deletingAddrId, setDeletingAddrId] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAddresses = useCallback(async () => {
    if (!token) return;
    try {
      const list = await api.listAddresses(token);
      setAddresses(list);
      if (list.length === 0) {
        setShowNewAddr(true);
      } else if (!selectedAddressId) {
        const def = list.find((a) => a.is_default) || list[0];
        setSelectedAddressId(def.id);
      }
    } catch {
      setShowNewAddr(true);
    }
  }, [token, selectedAddressId]);

  useEffect(() => {
    void loadAddresses();
  }, [loadAddresses]);

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || savingAddr) return;
    setSavingAddr(true);
    setError(null);
    const coords = CITY_DEFAULT_COORDS[newCity] || CITY_DEFAULT_COORDS.Bengaluru;
    try {
      const created = await api.createAddress(token, {
        label: newLabel.trim(),
        city: newCity,
        address_line: newLine.trim(),
        lat: coords.lat,
        lng: coords.lng,
        is_default: addresses.length === 0,
      });
      setAddresses((prev) => [created, ...prev]);
      setSelectedAddressId(created.id);
      setShowNewAddr(false);
      setNewLine("");
      setPrepared(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save address.");
    } finally {
      setSavingAddr(false);
    }
  };

  const handleDeleteAddress = async (addrId: string) => {
    if (!token || deletingAddrId) return;
    setDeletingAddrId(addrId);
    setError(null);
    try {
      await api.deleteAddress(token, addrId);
      setAddresses((prev) => {
        const next = prev.filter((a) => a.id !== addrId);
        if (selectedAddressId === addrId) {
          setSelectedAddressId(next[0]?.id || "");
          setPrepared(null);
        }
        if (next.length === 0) setShowNewAddr(true);
        return next;
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete address.");
    } finally {
      setDeletingAddrId(null);
    }
  };

  const handlePrepare = async () => {
    if (!token || preparing) return;
    const chosen = addresses.find((a) => a.id === selectedAddressId);
    if (!chosen || chosen.address_line.trim().length < 8) {
      setShowNewAddr(true);
      setError(
        "Please add and select a complete delivery address (door/flat number, street, and landmark) before continuing."
      );
      return;
    }
    setPreparing(true);
    setError(null);
    setExplicitChecked(false);
    setSecondConfirmChecked(false);
    try {
      const res = await api.prepareOrder(token, {
        address_id: chosen.id,
        user_lat: chosen.lat,
        user_lng: chosen.lng,
      });
      setPrepared(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not prepare order.");
    } finally {
      setPreparing(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (!token || !prepared || placing) return;
    if (!explicitChecked) {
      setError("Please check the explicit order confirmation box first.");
      return;
    }
    if (prepared.requires_second_confirmation && !secondConfirmChecked) {
      setError("Orders above ₹2,000 require the second confirmation checkbox.");
      return;
    }

    setPlacing(true);
    setError(null);
    try {
      const order = await api.confirmOrder(token, {
        confirmation_token: prepared.confirmation_token,
        explicit_user_confirmation: true,
        high_value_second_confirmation: prepared.requires_second_confirmation
          ? secondConfirmChecked
          : false,
        payment_method: paymentMethod,
      });
      await refreshCart();
      router.push(`/orders/${order.id}/success`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Order placement failed.");
      setPlacing(false);
    }
  };

  if (!cart || cart.items.length === 0) {
    return (
      <EmptyState
        title="Nothing to check out yet"
        description="Add items from any open restaurant before proceeding to checkout."
        actionHref="/restaurants"
        actionLabel="Explore Restaurants"
      />
    );
  }

  const step = prepared ? 3 : 1;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-ink">Checkout</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Explicit server-issued confirmation required before placing any order.
        </p>
      </div>

      {/* Stepper */}
      <div className="card-elevated flex items-center justify-between rounded-2xl px-6 py-4 text-xs font-bold">
        {["1. Address", "2. Payment", "3. Confirm"].map((label, idx) => (
          <div
            key={label}
            className={cn(
              "flex items-center gap-2",
              idx + 1 <= step ? "text-purple-royal" : "text-ink-muted"
            )}
          >
            <CheckCircle2
              className={cn(
                "h-4 w-4",
                idx + 1 <= step ? "text-purple-royal" : "text-lavender-border"
              )}
            />
            {label}
          </div>
        ))}
      </div>

      {error && <ErrorBanner message={error} />}

      {/* Address Section */}
      <div className="card-elevated space-y-4 rounded-3xl p-6">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <MapPin className="h-4 w-4 text-purple-royal" />
            Delivery Address
          </h2>
          <button
            type="button"
            onClick={() => setShowNewAddr((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-bold text-purple-royal hover:underline"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Address
          </button>
        </div>

        {showNewAddr && (
          <form onSubmit={handleAddAddress} className="space-y-3 rounded-2xl bg-lavender/40 p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                placeholder="Label (Home, Office)"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                className="rounded-xl border border-lavender-border bg-white px-3 py-2 text-xs focus:border-purple-royal focus:outline-none"
              />
              <select
                value={newCity}
                onChange={(e) => setNewCity(e.target.value)}
                className="rounded-xl border border-lavender-border bg-white px-3 py-2 text-xs focus:border-purple-royal focus:outline-none"
              >
                {OFFICIAL_CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <input
              required
              minLength={8}
              placeholder="Door/Flat/House No., Building, Street, Area, Landmark"
              value={newLine}
              onChange={(e) => setNewLine(e.target.value)}
              className="w-full rounded-xl border border-lavender-border bg-white px-3 py-2 text-xs focus:border-purple-royal focus:outline-none"
            />
            <button
              type="submit"
              disabled={savingAddr}
              className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-60"
            >
              {savingAddr && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {savingAddr ? "Saving..." : "Save Address"}
            </button>
          </form>
        )}

        {addresses.length === 0 ? (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs font-semibold text-amber-900">
            Delivery address required: please save your door/flat number, street, and landmark
            above before placing an order.
          </div>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {addresses.map((addr) => (
              <div
                key={addr.id}
                className={cn(
                  "flex items-start justify-between gap-2 rounded-2xl border p-3.5 text-left transition",
                  selectedAddressId === addr.id
                    ? "border-purple-royal bg-lavender/60 ring-1 ring-purple-royal"
                    : "border-lavender-border bg-white hover:bg-lavender/30"
                )}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAddressId(addr.id);
                    setPrepared(null);
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="text-xs font-bold text-ink">{addr.label}</p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {addr.address_line}, {addr.city}
                  </p>
                </button>
                <button
                  type="button"
                  disabled={deletingAddrId === addr.id}
                  onClick={() => handleDeleteAddress(addr.id)}
                  aria-label={`Delete address ${addr.label}`}
                  title="Delete address"
                  className="shrink-0 rounded-lg p-1.5 text-ink-muted hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                >
                  {deletingAddrId === addr.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Payment Method */}
      <div className="card-elevated space-y-4 rounded-3xl p-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-ink">
          <Wallet className="h-4 w-4 text-purple-royal" />
          Payment Method
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              { id: "upi", label: "UPI" },
              { id: "cod", label: "Cash (COD)" },
              { id: "card", label: "Card" },
              { id: "wallet", label: "Wallet" },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setPaymentMethod(m.id)}
              className={cn(
                "rounded-2xl border py-3 text-xs font-bold uppercase transition",
                paymentMethod === m.id
                  ? "border-purple-royal bg-lavender text-purple-royal ring-1 ring-purple-royal"
                  : "border-lavender-border bg-white text-ink-muted"
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Prepare & Confirm */}
      <div className="card-elevated space-y-4 rounded-3xl p-6">
        <div className="flex justify-between text-sm">
          <span className="text-ink-muted">
            {cart.restaurant_name} · {cart.item_count} items
          </span>
          <span className="font-extrabold text-ink">{formatInr(cart.total_inr)}</span>
        </div>

        {!prepared ? (
          <button
            type="button"
            disabled={preparing || !selectedAddressId}
            onClick={handlePrepare}
            className="btn-primary flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-bold disabled:opacity-50"
          >
            {preparing && <Loader2 className="h-4 w-4 animate-spin" />}
            {selectedAddressId
              ? "Review Authoritative Summary & ETA"
              : "Add Delivery Address Above First"}
          </button>
        ) : (
          <div className="space-y-4 rounded-2xl border border-purple-royal/30 bg-lavender/40 p-4">
            {(() => {
              const chosen = addresses.find((a) => a.id === selectedAddressId);
              return chosen ? (
                <div className="rounded-xl border border-lavender-border bg-white/90 px-3 py-2 text-xs text-ink">
                  <span className="font-bold text-purple-royal">Delivering to ({chosen.label}): </span>
                  {chosen.address_line}, {chosen.city}
                </div>
              ) : null;
            })()}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <span className="text-ink-muted">Subtotal</span>
              <span className="text-right font-bold">{formatInr(prepared.subtotal_inr)}</span>
              <span className="text-ink-muted">Delivery Fee</span>
              <span className="text-right font-bold">{formatInr(prepared.delivery_fee_inr)}</span>
              <span className="text-ink-muted">Estimated ETA</span>
              <span className="text-right font-bold">~{prepared.eta_minutes} min</span>
              <span className="text-sm font-extrabold text-ink">Final Total</span>
              <span className="text-right text-sm font-extrabold text-purple-royal">
                {formatInr(prepared.total_inr)}
              </span>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 text-xs font-medium text-ink">
              <input
                type="checkbox"
                checked={explicitChecked}
                onChange={(e) => setExplicitChecked(e.target.checked)}
                className="mt-0.5 accent-[#6D28D9]"
              />
              <span>
                I explicitly confirm placing this order of{" "}
                <strong>{formatInr(prepared.total_inr)}</strong> from{" "}
                <strong>{prepared.restaurant_name}</strong>.
              </span>
            </label>

            {prepared.requires_second_confirmation && (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
                <input
                  type="checkbox"
                  checked={secondConfirmChecked}
                  onChange={(e) => setSecondConfirmChecked(e.target.checked)}
                  className="mt-0.5 accent-amber-600"
                />
                <span>
                  Second Confirmation Required: I acknowledge this order exceeds{" "}
                  {formatInr(prepared.high_value_threshold_inr)} and approve placement.
                </span>
              </label>
            )}

            <button
              type="button"
              disabled={placing}
              onClick={handlePlaceOrder}
              className="btn-primary flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-bold"
            >
              {placing && <Loader2 className="h-4 w-4 animate-spin" />}
              Place Order ({formatInr(prepared.total_inr)})
            </button>
          </div>
        )}

        <p className="flex items-center justify-center gap-1.5 text-[11px] text-ink-muted">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          Protected by single-use server confirmation token
        </p>
        <div className="text-center">
          <Link href="/cart" className="text-xs font-semibold text-purple-royal hover:underline">
            ← Back to Cart
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <AppShell>
      <RequireAuth>
        <CheckoutContent />
      </RequireAuth>
    </AppShell>
  );
}
