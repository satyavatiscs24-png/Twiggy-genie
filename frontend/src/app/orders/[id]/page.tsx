"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Clock, Loader2, RefreshCw, RotateCcw } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ErrorBanner, RequireAuth } from "@/components/StateViews";
import { useApp } from "@/lib/auth-context";
import { api, ApiError } from "@/lib/api";
import type { Order } from "@/types/api";
import { cn, formatInr, formatOrderStatus, formatShortDate } from "@/lib/utils";

const STEPS = [
  { key: "PLACED", label: "Order Placed" },
  { key: "ACCEPTED", label: "Accepted by Restaurant" },
  { key: "PREPARING", label: "Preparing Your Food" },
  { key: "OUT_FOR_DELIVERY", label: "Out for Delivery" },
  { key: "DELIVERED", label: "Delivered" },
] as const;

function OrderTrackingContent() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { token, refreshCart } = useApp();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [reordering, setReordering] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleReorder = async () => {
    if (!token || !order || reordering) return;
    setReordering(true);
    setError(null);
    try {
      for (let i = 0; i < order.items.length; i++) {
        const item = order.items[i];
        await api.addToCart(token, {
          dish_id: item.dish_id,
          quantity: item.quantity,
          replace_existing_restaurant: i === 0,
        });
      }
      await refreshCart();
      router.push("/cart");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not reorder items."
      );
      setReordering(false);
    }
  };

  const loadOrder = useCallback(async () => {
    if (!token || !id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getOrder(token, id);
      setOrder(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load order.");
    } finally {
      setLoading(false);
    }
  }, [token, id]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  const activeIdx = order
    ? Math.max(
        0,
        STEPS.findIndex(
          (s) =>
            s.key === order.status.toUpperCase() ||
            (order.status.toLowerCase() === "confirmed" && s.key === "PLACED")
        )
      )
    : 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/orders"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-muted hover:text-purple-royal"
        >
          <ArrowLeft className="h-4 w-4" />
          All Orders
        </Link>
        <button
          type="button"
          onClick={loadOrder}
          className="inline-flex items-center gap-1.5 rounded-xl border border-lavender-border bg-white px-3 py-1.5 text-xs font-semibold text-purple-royal hover:bg-lavender"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Status
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadOrder} />}

      {loading && !order ? (
        <div className="flex justify-center py-16 text-sm text-ink-muted">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-purple-royal" />
          Loading order tracking...
        </div>
      ) : order ? (
        <div className="grid gap-6 md:grid-cols-12">
          <div className="card-elevated space-y-5 rounded-3xl p-6 md:col-span-7">
            <div>
              <p className="font-mono text-xs font-bold text-purple-royal">
                {order.order_number}
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold text-ink">
                {formatOrderStatus(order.status)}
              </h1>
              <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-ink-muted">
                <Clock className="h-3.5 w-3.5 text-purple-royal" />
                Placed {formatShortDate(order.created_at)} · Est. {order.eta_minutes} min
              </p>
              <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-lavender/70 px-2.5 py-0.5 text-[10px] font-bold text-purple-royal">
                Simulated 5-stage live tracking
              </p>
            </div>

            <div className="space-y-4">
              {STEPS.map((step, idx) => {
                const done = idx <= activeIdx;
                return (
                  <div key={step.key} className="flex items-center gap-3">
                    <div
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                        done
                          ? "bg-purple-royal text-white shadow-sm"
                          : "bg-lavender text-ink-muted"
                      )}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </div>
                    <div>
                      <p
                        className={cn(
                          "text-sm font-bold",
                          done ? "text-ink" : "text-ink-muted"
                        )}
                      >
                        {step.label}
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        {done ? (idx === activeIdx ? "Current status" : "Completed") : "Pending"}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-4 md:col-span-5">
            <img
              src="/images/delivery-scooter.jpg"
              alt="Delivery partner"
              className="h-44 w-full rounded-3xl object-cover shadow-md"
            />
            <div className="card-elevated rounded-3xl p-5">
              <h2 className="text-sm font-bold text-ink">
                {order.restaurant_name || order.restaurant_id}
              </h2>
              <div className="mt-3 space-y-2 border-b border-lavender-border pb-3 text-xs">
                {order.items.map((item) => (
                  <div key={item.dish_id} className="flex justify-between gap-2">
                    <span className="text-ink-muted">
                      {item.quantity}× {item.dish_name}
                    </span>
                    <span className="font-semibold text-ink">
                      {formatInr(item.line_total_inr)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex justify-between text-sm font-extrabold text-ink">
                <span>Total</span>
                <span className="text-purple-royal">{formatInr(order.total_inr)}</span>
              </div>
              <button
                type="button"
                disabled={reordering || order.items.length === 0}
                onClick={handleReorder}
                className="btn-primary mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold"
              >
                {reordering ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" />
                )}
                One-Click Reorder
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function OrderTrackingPage() {
  return (
    <AppShell>
      <RequireAuth>
        <OrderTrackingContent />
      </RequireAuth>
    </AppShell>
  );
}
