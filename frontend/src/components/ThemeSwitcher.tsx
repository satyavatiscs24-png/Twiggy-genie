"use client";

import React, { useState } from "react";
import { Monitor, Moon, Sparkles, Sun } from "lucide-react";
import { useTheme, type ThemeMode } from "@/lib/theme-context";
import { cn } from "@/lib/utils";

const THEME_OPTIONS: Array<{
  mode: ThemeMode;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  swatch: string;
}> = [
  {
    mode: "light",
    label: "Light",
    desc: "Warm ivory & royal purple",
    icon: Sun,
    swatch: "bg-gradient-to-br from-[#FAF8F5] via-[#F0EBFF] to-[#6D28D9]",
  },
  {
    mode: "dark",
    label: "Dark",
    desc: "Midnight plum & champagne gold",
    icon: Moon,
    swatch: "bg-gradient-to-br from-[#0F0A1A] via-[#251A3E] to-[#A78BFA]",
  },
  {
    mode: "lavender",
    label: "Lavender",
    desc: "Soft lavender & cream calm",
    icon: Sparkles,
    swatch: "bg-gradient-to-br from-[#EAE1FF] via-[#FFFDF9] to-[#7C3AED]",
  },
  {
    mode: "system",
    label: "System",
    desc: "Matches device preference",
    icon: Monitor,
    swatch: "bg-gradient-to-br from-[#FAF8F5] via-[#6D28D9] to-[#120C21]",
  },
];

export function ThemeSwitcherCards() {
  const { mode, setMode } = useTheme();
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {THEME_OPTIONS.map(({ mode: optMode, label, desc, icon: Icon, swatch }) => {
        const active = mode === optMode;
        return (
          <button
            key={optMode}
            type="button"
            onClick={() => setMode(optMode)}
            aria-pressed={active}
            className={cn(
              "group flex flex-col items-start gap-2 rounded-2xl border p-3 text-left transition-all",
              active
                ? "border-purple-royal bg-surface-tint ring-2 ring-purple-royal/30"
                : "border-border-subtle bg-surface hover:border-purple-royal/50"
            )}
          >
            <div className={cn("h-8 w-full rounded-xl shadow-inner", swatch)} />
            <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
              <Icon className="h-3.5 w-3.5 text-purple-royal" />
              {label}
            </div>
            <p className="text-[11px] leading-tight text-ink-muted">{desc}</p>
          </button>
        );
      })}
    </div>
  );
}

export function ThemeQuickToggle() {
  const { mode, resolved, setMode } = useTheme();
  const [open, setOpen] = useState(false);

  const ActiveIcon =
    mode === "system" ? Monitor : resolved === "dark" ? Moon : resolved === "lavender" ? Sparkles : Sun;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Switch theme"
        aria-expanded={open}
        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border-subtle bg-surface text-purple-royal transition hover:bg-surface-tint"
      >
        <ActiveIcon className="h-4 w-4" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="card-elevated absolute right-0 z-50 mt-2 w-44 rounded-2xl p-1.5">
            {THEME_OPTIONS.map(({ mode: optMode, label, icon: Icon }) => {
              const active = mode === optMode;
              return (
                <button
                  key={optMode}
                  type="button"
                  onClick={() => {
                    setMode(optMode);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition",
                    active
                      ? "bg-surface-tint text-purple-royal"
                      : "text-ink-muted hover:bg-surface-tint/60 hover:text-ink"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                  {active && <span className="ml-auto text-[10px] font-bold">●</span>}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
