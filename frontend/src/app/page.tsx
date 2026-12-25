"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  Search,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { useApp } from "@/lib/auth-context";
import { ThemeQuickToggle } from "@/components/ThemeSwitcher";

const FEATURES = [
  {
    icon: Sparkles,
    title: "AI Agent Chat & Order",
    desc: "Natural conversations powered by Gemini invoking real MCP commerce tools.",
  },
  {
    icon: Brain,
    title: "Smart Recommendations",
    desc: "Dishes matched to your city, budget, spice preference, and real ratings.",
  },
  {
    icon: ShieldCheck,
    title: "Allergy-Safe Guardrails",
    desc: "Hard server-side blocking for allergens, diets, and closed restaurants.",
  },
  {
    icon: Zap,
    title: "Explicit Confirmations",
    desc: "Authoritative pricing and double confirmation above ₹2,000 before ordering.",
  },
];

export default function LandingPage() {
  const router = useRouter();
  const { user } = useApp();
  const [query, setQuery] = useState("");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      router.push(user ? "/chat" : "/restaurants");
      return;
    }
    if (user) {
      router.push(`/chat?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push(`/restaurants?q=${encodeURIComponent(trimmed)}`);
    }
  };

  return (
    <div className="min-h-screen bg-ivory">
      {/* Dark Royal Plum Hero */}
      <section className="bg-genie-hero relative overflow-hidden text-white">
        <div className="mx-auto max-w-7xl px-4 pb-20 pt-6 sm:px-6 lg:pb-24">
          {/* Top Navigation */}
          <header className="flex items-center justify-between gap-4">
            <Link href="/" className="flex items-center gap-2.5">
              <img
                src="/images/genie-girl-hero.jpg"
                alt="Twiggy Genie"
                className="h-10 w-10 rounded-full object-cover object-top ring-2 ring-gold/50"
              />
              <span className="font-display text-xl font-bold tracking-tight">
                Twiggy <span className="text-gold">Genie</span>
              </span>
            </Link>

            <nav className="hidden items-center gap-7 text-sm font-medium text-white/80 md:flex">
              <Link href="/restaurants" className="transition hover:text-white">
                Restaurants
              </Link>
              <Link href="/chat" className="transition hover:text-white">
                Genie AI
              </Link>
              <a href="#features" className="transition hover:text-white">
                Safety & Features
              </a>
            </nav>

            <div className="flex items-center gap-2.5">
              <ThemeQuickToggle />
              {user ? (
                <Link
                  href="/home"
                  className="btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
                >
                  Open Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/auth"
                    className="rounded-xl px-4 py-2 text-sm font-semibold text-white/85 transition hover:text-white"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/auth?mode=register"
                    className="btn-gold inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm"
                  >
                    Get Started
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </>
              )}
            </div>
          </header>

          {/* Hero Split Content */}
          <div className="mt-14 grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-gold">
                <Sparkles className="h-3.5 w-3.5" />
                Chat • Discover • Order Safely
              </div>

              <h1 className="mt-6 font-display text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
                Cravings,
                <br />
                understood.
                <br />
                <span className="text-gold">Food, found.</span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-white/75 sm:text-lg">
                Meet your AI food ordering concierge backed by real restaurant menus,
                strict allergen & dietary enforcement, transparent MCP tool execution,
                and explicit order confirmation.
              </p>

              <form
                onSubmit={handleSearch}
                className="mt-8 flex max-w-xl items-center gap-2 rounded-2xl bg-white p-2 shadow-2xl shadow-black/30"
              >
                <Search className="ml-3 h-5 w-5 shrink-0 text-purple-royal" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="What are you craving today? (e.g., spicy veg under ₹300)"
                  className="w-full bg-transparent py-2 text-sm font-medium text-ink placeholder:text-ink-muted/70 focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Search or ask Genie"
                  className="btn-primary flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                >
                  <ArrowRight className="h-5 w-5" />
                </button>
              </form>

              <div className="mt-6 flex flex-wrap items-center gap-4 text-xs text-white/75">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-gold" />
                  120 official restaurants
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-gold" />
                  3,000 real dishes across 6 cities
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-gold" />
                  Live Gemini + MCP tools
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative">
                <div className="overflow-hidden rounded-[2rem] border border-white/15 shadow-2xl shadow-black/45">
                  <img
                    src="/images/hero-biryani.jpg"
                    alt="Aromatic Indian Biryani served warm"
                    className="h-[340px] w-full object-cover sm:h-[420px]"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#171322]/95 via-[#171322]/45 to-transparent p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-gold">
                          Live AI Guardrails
                        </p>
                        <p className="text-sm font-medium text-white">
                          Real server-verified prices, allergens & delivery ETAs
                        </p>
                      </div>
                      <Link
                        href="/chat"
                        className="rounded-xl bg-white/15 px-4 py-2 text-xs font-semibold text-white ring-1 ring-white/25 backdrop-blur-sm transition hover:bg-white/25"
                      >
                        Try Genie Chat →
                      </Link>
                    </div>
                  </div>
                </div>
                <img
                  src="/images/genie-girl-hero.jpg"
                  alt="Twiggy Genie mascot waving with golden platter"
                  className="absolute -right-4 -top-10 hidden h-36 w-36 rounded-full border-4 border-gold object-cover object-top shadow-2xl shadow-purple-royal/50 sm:block"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Pillars */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-purple-royal">
            Built for trust & delight
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold text-ink sm:text-4xl">
            The smartest, safest way to order food
          </h2>
          <p className="mt-3 text-sm text-ink-muted sm:text-base">
            Every recommendation, filter, cart update, and confirmation flows through our
            authenticated FastAPI Commerce API and remote MCP server.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="card-elevated card-elevated-hover rounded-3xl p-6"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-lavender text-purple-royal">
                <Icon className="h-6 w-6" />
              </div>
              <h3 className="text-base font-bold text-ink">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{desc}</p>
            </div>
          ))}
        </div>

        {/* Bottom CTA Banner */}
        <div className="bg-genie-hero mt-16 flex flex-col items-center justify-between gap-6 rounded-[2rem] px-8 py-12 text-center text-white md:flex-row md:text-left">
          <div className="flex items-center gap-5">
            <img
              src="/images/genie-girl-hero.jpg"
              alt="Twiggy Genie mascot"
              className="hidden h-20 w-20 rounded-full border-2 border-gold object-cover object-top shadow-lg sm:block"
            />
            <div>
              <h3 className="font-display text-2xl font-bold sm:text-3xl">
                Ready for dinner without the guesswork?
              </h3>
              <p className="mt-1 text-sm text-white/75">
                Set your dietary & allergy profile once — Twiggy Genie enforces it everywhere.
              </p>
            </div>
          </div>
          <Link
            href={user ? "/chat" : "/auth?mode=register"}
            className="btn-gold inline-flex shrink-0 items-center gap-2 rounded-2xl px-7 py-3.5 text-sm"
          >
            {user ? "Chat with Genie" : "Get Started Today"}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
