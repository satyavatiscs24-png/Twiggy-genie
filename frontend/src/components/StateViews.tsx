"use client";

import React from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, Loader2 } from "lucide-react";
import { useApp } from "@/lib/auth-context";

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 rounded-xl border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionHref,
  actionLabel,
}: {
  title: string;
  description: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <div className="card-elevated flex flex-col items-center justify-center rounded-3xl px-6 py-12 text-center">
      <img
        src="/images/genie-girl-thinking.jpg"
        alt="Twiggy Genie"
        className="mb-4 h-24 w-24 rounded-full object-cover object-top shadow-lg ring-4 ring-surface-tint"
      />
      <h3 className="text-lg font-bold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-ink-muted">{description}</p>
      {actionHref && actionLabel && (
        <Link
          href={actionHref}
          className="btn-primary mt-5 inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-semibold"
        >
          {actionLabel}
          <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}

export function CardSkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-3xl border border-lavender-border bg-white"
        >
          <div className="h-36 animate-pulse bg-lavender" />
          <div className="space-y-2.5 p-4">
            <div className="h-4 w-2/3 animate-pulse rounded-lg bg-lavender" />
            <div className="h-3 w-1/2 animate-pulse rounded-lg bg-lavender/70" />
            <div className="h-3 w-3/4 animate-pulse rounded-lg bg-lavender/60" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, authLoading } = useApp();

  if (authLoading) {
    return (
      <div className="flex min-h-[55vh] items-center justify-center">
        <div className="flex items-center gap-2.5 rounded-2xl bg-white px-5 py-3 text-sm font-medium text-ink-muted shadow-sm ring-1 ring-lavender-border">
          <Loader2 className="h-4 w-4 animate-spin text-purple-royal" />
          Loading your account...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="card-elevated rounded-3xl p-8 text-center">
          <img
            src="/images/genie-girl-hero.jpg"
            alt="Twiggy Genie"
            className="mx-auto mb-5 h-24 w-24 rounded-full object-cover object-top shadow-lg ring-4 ring-surface-tint"
          />
          <h2 className="font-display text-2xl font-bold text-ink">
            Sign in to continue
          </h2>
          <p className="mt-2 text-sm text-ink-muted">
            Sign in or create a Twiggy Genie account to access your AI concierge,
            personalized allergy guardrails, cart, and orders.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/auth"
              className="btn-primary inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3 text-sm font-semibold"
            >
              Sign In / Create Account
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
