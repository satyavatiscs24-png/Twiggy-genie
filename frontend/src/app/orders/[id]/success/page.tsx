"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ErrorBanner, RequireAuth } from "@/components/StateViews";
import { useApp } from "@/lib/auth-context";
import { api, ApiError } from "@/lib/api";
import type { Order } from "@/types/api";
import { formatInr } from "@/lib/utils";

function OrderSuccessContent() {
  const { id } = useParams<{ id: string }>();
  const { token } = useApp();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token || !id) return;
    api
      .getOrder(token, id)
      .then(setOrder)
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Could not load order receipt.")
      );
  }, [token, id]);

  return (
    <div className="mx-auto max-w-xl py-6">
      {error && <ErrorBanner message={error} />}
      <div className="card-elevated overflow-hidden rounded-[2rem] p-8 text-center">
        <img
          src="/images/genie-girl-hero.jpg"
          alt="Twiggy Genie celebrating your order"
          className="mx-auto mb-3 h-24 w-24 rounded-full object-cover object-top shadow-lg ring-4 ring-gold/40"
        />
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <h1 className="font-display text-3xl font-bold text-ink">
          Order Placed Successfully!
        </h1>
        {order ? (
          <>
            <p className="mt-2 text-sm text-ink-muted">
              Order ID:{" "}
              <span className="font-mono font-bold text-purple-royal">
                {order.order_number}
              </span>
            </p>
            <img
              src="/images/delivery-scooter.jpg"
              alt="Delivery on the way"
              className="mx-auto my-6 h-48 w-full max-w-sm rounded-3xl object-cover shadow-md"
            />
            <div className="rounded-2xl bg-lavender/60 p-4 text-left text-sm">
              <div className="flex justify-between">
                <span className="text-ink-muted">Restaurant</span>
                <span className="font-bold text-ink">{order.restaurant_name || order.restaurant_id}</span>
              </div>
              <div className="mt-1.5 flex justify-between">
                <span className="text-ink-muted">Estimated Delivery</span>
                <span className="font-bold text-ink">~{order.eta_minutes} min</span>
              </div>
              <div className="mt-1.5 flex justify-between">
                <span className="text-ink-muted">Total Paid ({order.payment_method.toUpperCase()})</span>
                <span className="font-extrabold text-purple-royal">{formatInr(order.total_inr)}</span>
              </div>
            </div>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Link
                href={`/orders/${order.id}`}
                className="btn-primary inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3 text-sm font-bold"
              >
                Track Order Live
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/home"
                className="rounded-2xl border border-lavender-border bg-white px-6 py-3 text-sm font-semibold text-ink hover:bg-lavender/50"
              >
                Back to Home
              </Link>
            </div>
          </>
        ) : !error ? (
          <div className="flex items-center justify-center py-10 text-sm text-ink-muted">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-purple-royal" />
            Loading confirmation receipt...
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default function OrderSuccessPage() {
  return (
    <AppShell>
      <RequireAuth>
        <OrderSuccessContent />
      </RequireAuth>
    </AppShell>
  );
}
