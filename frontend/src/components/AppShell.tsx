"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Compass,
  Home,
  ReceiptText,
  ShoppingBag,
  Sparkles,
  Store,
  UserCircle2,
} from "lucide-react";
import { useApp } from "@/lib/auth-context";
import { ThemeQuickToggle } from "@/components/ThemeSwitcher";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/chat", label: "Genie AI", icon: Sparkles },
  { href: "/restaurants", label: "Discover", icon: Store },
  { href: "/recommendations", label: "For You", icon: Compass },
  { href: "/orders", label: "Orders", icon: ReceiptText },
];

export function AppShell({
  children,
  fullWidth = false,
}: {
  children: React.ReactNode;
  fullWidth?: boolean;
}) {
  const pathname = usePathname();
  const { user, cart } = useApp();
  const cartCount = cart?.item_count ?? 0;

  return (
    <div className="flex min-h-screen flex-col bg-ivory pb-20 lg:pb-0">
      {/* Desktop & Tablet Top Navigation */}
      <header className="bg-header-surface sticky top-0 z-40 border-b border-border-subtle backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href={user ? "/home" : "/"} className="flex shrink-0 items-center gap-2.5">
            <img
              src="/images/genie-girl-hero.jpg"
              alt="Twiggy Genie"
              className="h-9 w-9 rounded-full object-cover object-top shadow-sm ring-2 ring-purple-royal/30"
            />
            <span className="font-display text-lg font-bold tracking-tight text-ink">
              Twiggy <span className="text-purple-royal">Genie</span>
            </span>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active =
                pathname === href || (href !== "/home" && pathname.startsWith(href));
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition",
                    active
                      ? "bg-lavender text-purple-royal"
                      : "text-ink-muted hover:bg-lavender/60 hover:text-ink"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <ThemeQuickToggle />
            <Link
              href="/cart"
              aria-label={`Cart (${cartCount} items)`}
              className={cn(
                "relative inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold transition",
                pathname.startsWith("/cart")
                  ? "border-purple-royal bg-lavender text-purple-royal"
                  : "border-lavender-border bg-white text-ink hover:bg-lavender/50"
              )}
            >
              <ShoppingBag className="h-4 w-4 text-purple-royal" />
              <span className="hidden sm:inline">Cart</span>
              {cartCount > 0 && (
                <span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-purple-royal px-1.5 text-[11px] font-bold text-white">
                  {cartCount}
                </span>
              )}
            </Link>

            {user ? (
              <Link
                href="/profile"
                className={cn(
                  "inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-sm font-semibold transition",
                  pathname.startsWith("/profile")
                    ? "border-purple-royal bg-lavender text-purple-royal"
                    : "border-lavender-border bg-white text-ink hover:bg-lavender/50"
                )}
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-purple-royal text-xs font-bold text-white">
                  {user.full_name.slice(0, 2).toUpperCase()}
                </span>
                <span className="hidden max-w-[110px] truncate lg:inline">
                  {user.full_name.split(" ")[0]}
                </span>
              </Link>
            ) : (
              <Link
                href="/auth"
                className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold"
              >
                <UserCircle2 className="h-4 w-4" />
                Sign In
              </Link>
            )}
          </div>
        </div>
      </header>

      <main
        className={cn(
          "flex-1",
          fullWidth ? "w-full" : "mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8"
        )}
      >
        {children}
      </main>

      {/* Mobile & Tablet Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="bg-header-surface fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border-subtle px-2 py-1.5 backdrop-blur-md lg:hidden"
      >
        {[
          { href: "/home", label: "Home", icon: Home },
          { href: "/restaurants", label: "Discover", icon: Store },
          { href: "/chat", label: "Genie", icon: Sparkles },
          { href: "/orders", label: "Orders", icon: ReceiptText },
          { href: "/profile", label: "Profile", icon: UserCircle2 },
        ].map(({ href, label, icon: Icon }) => {
          const active = pathname === href || (href !== "/home" && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition",
                active ? "text-purple-royal" : "text-ink-muted"
              )}
            >
              <Icon className={cn("h-5 w-5", active && "text-purple-royal")} />
              {label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
