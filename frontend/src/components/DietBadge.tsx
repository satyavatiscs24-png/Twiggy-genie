"use client";

import React from "react";
import { AlertTriangle, Flame, Leaf, ShieldCheck } from "lucide-react";
import { cn, formatAllergenLabel, formatSpiceLevel } from "@/lib/utils";

export function VegIndicator({ vegType }: { vegType: string }) {
  const isVeg = vegType === "veg";
  const isEgg = vegType === "egg";
  const color = isVeg ? "border-emerald-600 text-emerald-600" : isEgg ? "border-amber-600 text-amber-600" : "border-rose-600 text-rose-600";
  const dot = isVeg ? "bg-emerald-600" : isEgg ? "bg-amber-600" : "bg-rose-600";
  const label = isVeg ? "Vegetarian" : isEgg ? "Eggetarian" : "Non-veg";

  return (
    <span
      title={label}
      aria-label={label}
      className={cn(
        "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border-[1.5px] bg-white",
        color
      )}
    >
      <span className={cn("h-2 w-2 rounded-full", dot)} />
    </span>
  );
}

export function JainBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
      <Leaf className="h-3 w-3" />
      Jain
    </span>
  );
}

export function SpiceBadge({ level }: { level: number }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
        level >= 4
          ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
          : level >= 2
          ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
          : "bg-lavender text-purple-royal ring-1 ring-lavender-border"
      )}
    >
      <Flame className="h-3 w-3" />
      {formatSpiceLevel(level)} ({level}/5)
    </span>
  );
}

export function AllergenBadges({
  allergens,
  userAllergens = [],
}: {
  allergens: string[];
  userAllergens?: string[];
}) {
  if (!allergens.length) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
        <ShieldCheck className="h-3 w-3" />
        No listed allergens
      </span>
    );
  }
  const userSet = new Set(userAllergens.map((a) => a.toLowerCase()));
  return (
    <div className="flex flex-wrap gap-1">
      {allergens.map((a) => {
        const conflict = userSet.has(a.toLowerCase());
        return (
          <span
            key={a}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
              conflict
                ? "bg-rose-100 text-rose-800 ring-1 ring-rose-300 font-semibold"
                : "bg-zinc-100 text-zinc-600"
            )}
          >
            {conflict && <AlertTriangle className="h-3 w-3" />}
            {formatAllergenLabel(a)}
          </span>
        );
      })}
    </div>
  );
}
