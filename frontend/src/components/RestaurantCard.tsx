"use client";

import React from "react";
import Link from "next/link";
import { Check, Clock, MapPin, Scale, Star, Utensils } from "lucide-react";
import type { Restaurant } from "@/types/api";
import { cn, cuisinePhoto, formatPriceBand } from "@/lib/utils";

export function RestaurantCard({
  restaurant,
  compareSelected = false,
  onToggleCompare,
}: {
  restaurant: Restaurant;
  compareSelected?: boolean;
  onToggleCompare?: (restaurant: Restaurant) => void;
}) {
  const photo = cuisinePhoto(restaurant.cuisine);
  const ratingNum = Number(restaurant.rating).toFixed(1);

  return (
    <div
      className={cn(
        "card-elevated card-elevated-hover group flex flex-col overflow-hidden rounded-3xl",
        !restaurant.is_open && "opacity-80",
        compareSelected && "ring-2 ring-purple-royal"
      )}
    >
      <Link href={`/restaurants/${restaurant.id}`} className="relative block h-40 overflow-hidden">
        <img
          src={photo}
          alt={restaurant.name}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#171322]/90 via-[#171322]/25 to-black/20" />

        <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
            <Utensils className="h-3 w-3 text-gold" />
            {restaurant.cuisine}
          </span>
          <span
            className={cn(
              "rounded-full px-2.5 py-1 text-[11px] font-bold tracking-wide",
              restaurant.is_open
                ? "bg-emerald-500/95 text-white shadow-sm"
                : "bg-zinc-900/85 text-zinc-200 ring-1 ring-white/20"
            )}
          >
            {restaurant.is_open ? "Open Now" : "Closed"}
          </span>
        </div>

        <div className="absolute inset-x-4 bottom-3 flex items-end justify-between gap-2">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-widest text-gold">
              {restaurant.id}
            </span>
            <h3 className="line-clamp-1 text-lg font-bold leading-snug text-white">
              {restaurant.name}
            </h3>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-white/95 px-2.5 py-1 text-xs font-extrabold text-[#171322] shadow-md">
            <Star className="h-3.5 w-3.5 fill-gold text-gold" />
            {ratingNum}
          </span>
        </div>
      </Link>

      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-ink-muted">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-purple-royal" />
            {restaurant.city}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-purple-royal" />
            {restaurant.open_hours}
          </span>
          <span className="font-bold text-ink">
            {formatPriceBand(restaurant.price_band)}
          </span>
        </div>

        <div className="flex items-center justify-between border-t border-border-subtle pt-2.5 text-xs">
          <Link
            href={`/restaurants/${restaurant.id}`}
            className="font-semibold text-purple-royal group-hover:underline"
          >
            {restaurant.is_open ? "View Menu & Order →" : "Browse Menu (Orders Closed)"}
          </Link>
          {onToggleCompare && (
            <button
              type="button"
              onClick={() => onToggleCompare(restaurant)}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition",
                compareSelected
                  ? "border-purple-royal bg-purple-royal text-white"
                  : "border-border-subtle bg-ivory text-ink-muted hover:border-purple-royal hover:text-purple-royal"
              )}
            >
              {compareSelected ? <Check className="h-3 w-3" /> : <Scale className="h-3 w-3" />}
              {compareSelected ? "Added" : "Compare"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
