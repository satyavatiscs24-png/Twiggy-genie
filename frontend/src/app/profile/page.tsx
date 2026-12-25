"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Loader2,
  LogOut,
  MapPin,
  Plus,
  ReceiptText,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ErrorBanner, RequireAuth } from "@/components/StateViews";
import { ThemeSwitcherCards } from "@/components/ThemeSwitcher";
import { useApp } from "@/lib/auth-context";
import { api, ApiError } from "@/lib/api";
import { OFFICIAL_CITIES, type Address } from "@/types/api";
import {
  CITY_DEFAULT_COORDS,
  formatAllergenLabel,
  formatDietLabel,
  formatInr,
  formatSpiceLevel,
} from "@/lib/utils";

function ProfileContent() {
  const router = useRouter();
  const { user, token, logout } = useApp();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [label, setLabel] = useState("Home");
  const [city, setCity] = useState(user?.city || "Bengaluru");
  const [line, setLine] = useState("");
  const [savingAddr, setSavingAddr] = useState(false);
  const [deletingAddrId, setDeletingAddrId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAddresses = useCallback(async () => {
    if (!token) return;
    try {
      const list = await api.listAddresses(token);
      setAddresses(list);
    } catch {
      // Ignore silent list fetch failure on initial render.
    }
  }, [token]);

  useEffect(() => {
    void loadAddresses();
  }, [loadAddresses]);

  const handleCreateAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || savingAddr) return;
    setSavingAddr(true);
    setError(null);
    const coords = CITY_DEFAULT_COORDS[city] || CITY_DEFAULT_COORDS.Bengaluru;
    try {
      const created = await api.createAddress(token, {
        label: label.trim(),
        city,
        address_line: line.trim(),
        lat: coords.lat,
        lng: coords.lng,
        is_default: addresses.length === 0,
      });
      setAddresses((prev) => [created, ...prev]);
      setLine("");
      setShowForm(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not add address.");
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
      setAddresses((prev) => prev.filter((a) => a.id !== addrId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete address.");
    } finally {
      setDeletingAddrId(null);
    }
  };

  if (!user) return null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header Card */}
      <div className="card-elevated flex flex-col justify-between gap-4 rounded-[2rem] p-6 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-purple-royal text-xl font-bold text-white shadow-md">
            {user.full_name.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-ink">{user.full_name}</h1>
            <p className="text-sm text-ink-muted">{user.email}</p>
            <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-purple-royal">
              <MapPin className="h-3.5 w-3.5" />
              {user.city || "City not set"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            logout();
            router.push("/");
          }}
          className="inline-flex items-center gap-1.5 self-start rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 sm:self-auto"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>

      {/* Appearance & Theme Selector (4 Modes: Light / Dark / Lavender / System) */}
      <div className="card-elevated space-y-4 rounded-3xl p-6">
        <div>
          <h2 className="text-base font-bold text-ink">Appearance & Theme</h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Choose your preferred Twiggy Genie visual theme. Saved automatically on this device.
          </p>
        </div>
        <ThemeSwitcherCards />
      </div>

      {/* Dietary & Safety Profile Summary */}
      <div className="card-elevated space-y-3 rounded-3xl p-6">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            Dietary & Allergy Guardrails
          </h2>
          <Link
            href="/onboarding"
            className="text-xs font-bold text-purple-royal hover:underline"
          >
            Edit Preferences →
          </Link>
        </div>

        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <span className="rounded-full bg-lavender px-3 py-1 text-purple-royal">
            Diet: {formatDietLabel(user.diet)}
          </span>
          {user.preferred_spice_level !== null && (
            <span className="rounded-full bg-amber-50 px-3 py-1 text-amber-800">
              Spice: {formatSpiceLevel(user.preferred_spice_level)} ({user.preferred_spice_level}/5)
            </span>
          )}
          {user.budget_inr && (
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">
              Budget: {formatInr(user.budget_inr)}
            </span>
          )}
          {user.allergens.map((a) => (
            <span
              key={a}
              className="rounded-full bg-rose-50 px-3 py-1 text-rose-700 ring-1 ring-rose-200"
            >
              Avoiding {formatAllergenLabel(a)}
            </span>
          ))}
        </div>
      </div>

      {/* Saved Addresses */}
      <div className="card-elevated space-y-4 rounded-3xl p-6">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <MapPin className="h-5 w-5 text-purple-royal" />
            Saved Delivery Addresses
          </h2>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-bold text-purple-royal hover:underline"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Address
          </button>
        </div>

        {error && <ErrorBanner message={error} />}

        {showForm && (
          <form onSubmit={handleCreateAddress} className="space-y-3 rounded-2xl bg-lavender/40 p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Label (Home, Work)"
                className="rounded-xl border border-lavender-border bg-white px-3 py-2 text-xs focus:border-purple-royal focus:outline-none"
              />
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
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
              value={line}
              onChange={(e) => setLine(e.target.value)}
              placeholder="Door/Flat/House No., Building, Street, Area, Landmark"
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
          <p className="text-xs text-ink-muted">No saved addresses yet.</p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {addresses.map((addr) => (
              <div
                key={addr.id}
                className="rounded-2xl border border-lavender-border bg-ivory p-3.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-ink">{addr.label}</span>
                    {addr.is_default && (
                      <span className="rounded-full bg-lavender px-2 py-0.5 text-[10px] font-bold text-purple-royal">
                        Default
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={deletingAddrId === addr.id}
                    onClick={() => handleDeleteAddress(addr.id)}
                    aria-label={`Delete address ${addr.label}`}
                    title="Delete address"
                    className="shrink-0 rounded-lg p-1 text-ink-muted hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                  >
                    {deletingAddrId === addr.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
                <p className="mt-1 text-ink-muted">
                  {addr.address_line}, {addr.city}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick Navigation */}
      <div className="card-elevated divide-y divide-lavender-border overflow-hidden rounded-3xl">
        {[
          { href: "/orders", label: "My Orders & History", icon: ReceiptText },
          { href: "/onboarding", label: "Dietary Preferences & Allergens", icon: ShieldCheck },
        ].map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="flex items-center justify-between px-6 py-4 text-sm font-semibold text-ink transition hover:bg-lavender/40"
          >
            <span className="flex items-center gap-3">
              <Icon className="h-4 w-4 text-purple-royal" />
              {label}
            </span>
            <ChevronRight className="h-4 w-4 text-ink-muted" />
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <AppShell>
      <RequireAuth>
        <ProfileContent />
      </RequireAuth>
    </AppShell>
  );
}
