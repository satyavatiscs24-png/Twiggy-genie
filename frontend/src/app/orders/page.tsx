"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Loader2, ReceiptText, RotateCcw } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EmptyState, ErrorBanner, RequireAuth } from "@/components/StateViews";
import { useApp } from "@/lib/auth-context";
import { api, ApiError } from "@/lib/api";
import type { Order } from "@/types/api";
import { cn, formatInr, formatOrderStatus, formatShortDate } from "@/lib/utils";

function OrdersContent() {
  const router = useRouter();
  const { token, refreshCart } = useApp();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [reorderingId, setReorderingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const list = await api.listOrders(token);
      setOrders(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load your orders.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const handleReorder = async (order: Order) => {
    if (!token || reorderingId) return;
    setReorderingId(order.id);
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
        err instanceof ApiError
          ? err.message
          : "Could not reorder items (the restaurant may be closed or items restricted)."
      );
    } finally {
      setReorderingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-ink">Your Orders</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Order history fetched directly from Supabase PostgreSQL with one-click reorder
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadOrders} />}

      {loading ? (
        <div className="flex justify-center py-14 text-sm text-ink-muted">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-purple-royal" />
          Loading order history...
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          title="No orders placed yet"
          description="Ask Twiggy Genie for personalized dishes or explore open restaurants near you."
          actionHref="/chat"
          actionLabel="Start with Genie AI"
        />
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <div
              key={order.id}
              className="card-elevated card-elevated-hover flex flex-col justify-between gap-4 rounded-3xl p-5 sm:flex-row sm:items-center"
            >
              <Link href={`/orders/${order.id}`} className="flex flex-1 items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-lavender text-purple-royal">
                  <ReceiptText className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm font-bold text-ink">
                    {order.restaurant_name || order.restaurant_id}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {formatInr(order.total_inr)} · {formatShortDate(order.created_at)} ·{" "}
                    <span className="font-mono">{order.order_number}</span>
                  </p>
                </div>
              </Link>

              <div className="flex items-center justify-end gap-2.5">
                <span
                  className={cn(
                    "rounded-full px-3 py-1 text-[11px] font-bold",
                    order.status === "delivered"
                      ? "bg-emerald-100 text-emerald-700"
                      : order.status === "cancelled"
                      ? "bg-rose-100 text-rose-700"
                      : "bg-lavender text-purple-royal"
                  )}
                >
                  {formatOrderStatus(order.status)}
                </span>
                <button
                  type="button"
                  disabled={reorderingId === order.id || order.items.length === 0}
                  onClick={() => handleReorder(order)}
                  className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
                >
                  {reorderingId === order.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RotateCcw className="h-3.5 w-3.5" />
                  )}
                  Reorder
                </button>
                <Link
                  href={`/orders/${order.id}`}
                  aria-label="Track order"
                  className="rounded-xl p-1.5 text-ink-muted hover:bg-lavender hover:text-purple-royal"
                >
                  <ChevronRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function OrdersPage() {
  return (
    <AppShell>
      <RequireAuth>
        <OrdersContent />
      </RequireAuth>
    </AppShell>
  );
}
