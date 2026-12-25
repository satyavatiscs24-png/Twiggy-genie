"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, MapPin, Star, X } from "lucide-react";
import { api } from "@/lib/api";
import type { EtaResponse, Restaurant } from "@/types/api";
import { CITY_DEFAULT_COORDS, cn, cuisinePhoto, formatPriceBand } from "@/lib/utils";

export function CompareModal({
  restaurants,
  onRemove,
  onClose,
}: {
  restaurants: Restaurant[];
  onRemove: (id: string) => void;
  onClose: () => void;
}) {
  const [etas, setEtas] = useState<Record<string, EtaResponse | null>>({});

  useEffect(() => {
    let active = true;
    const fetchAll = async () => {
      const next: Record<string, EtaResponse | null> = {};
      await Promise.all(
        restaurants.map(async (r) => {
          const coords = CITY_DEFAULT_COORDS[r.city] || CITY_DEFAULT_COORDS.Bengaluru;
          try {
            next[r.id] = await api.getEta(r.id, {
              user_lat: coords.lat,
              user_lng: coords.lng,
            });
          } catch {
            next[r.id] = null;
          }
        })
      );
      if (active) setEtas(next);
    };
    void fetchAll();
    return () => {
      active = false;
    };
  }, [restaurants]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Compare Restaurants"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
    >
      <div className="card-elevated max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-[2rem] p-6">
        <div className="flex items-center justify-between border-b border-border-subtle pb-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-ink">
              Compare Restaurants
            </h2>
            <p className="text-xs text-ink-muted">
              Side-by-side live rating, price band, open hours, and estimated delivery time
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border-subtle bg-ivory text-ink hover:bg-surface-tint"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {restaurants.map((r) => {
            const eta = etas[r.id];
            return (
              <div
                key={r.id}
                className="flex flex-col overflow-hidden rounded-3xl border border-border-subtle bg-ivory"
              >
                <div className="relative h-28">
                  <img
                    src={cuisinePhoto(r.cuisine)}
                    alt={r.name}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => onRemove(r.id)}
                    aria-label={`Remove ${r.name} from comparison`}
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex flex-1 flex-col gap-3 p-4 text-xs">
                  <div>
                    <span className="font-mono text-[10px] font-bold text-purple-royal">
                      {r.id} · {r.cuisine}
                    </span>
                    <h3 className="text-base font-bold text-ink">{r.name}</h3>
                  </div>

                  <div className="space-y-2 border-t border-border-subtle pt-3">
                    <div className="flex items-center justify-between">
                      <span className="text-ink-muted">Status</span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-bold",
                          r.is_open
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        )}
                      >
                        {r.is_open ? "Open Now" : "Closed"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-ink-muted">Rating</span>
                      <span className="inline-flex items-center gap-1 font-bold text-ink">
                        <Star className="h-3.5 w-3.5 fill-gold text-gold" />
                        {Number(r.rating).toFixed(1)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-ink-muted">Price Band</span>
                      <span className="font-bold text-ink">
                        {formatPriceBand(r.price_band)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 text-ink-muted">
                        <Clock className="h-3 w-3" />
                        Est. Delivery
                      </span>
                      <span className="font-bold text-purple-royal">
                        {eta ? `~${eta.eta_minutes} min` : "Loading..."}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 text-ink-muted">
                        <MapPin className="h-3 w-3" />
                        City
                      </span>
                      <span className="font-semibold text-ink">{r.city}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-ink-muted">Hours</span>
                      <span className="font-semibold text-ink">{r.open_hours}</span>
                    </div>
                  </div>

                  <Link
                    href={`/restaurants/${r.id}`}
                    className="btn-primary mt-auto inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold"
                  >
                    View Menu
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
