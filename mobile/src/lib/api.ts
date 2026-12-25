import Constants from "expo-constants";
import type {
  Cart,
  ChatResponse,
  MenuResponse,
  Order,
  OrderPrepareResponse,
  Restaurant,
  TokenResponse,
  User,
} from "./types";

const extraUrl = Constants.expoConfig?.extra?.commerceApiUrl as string | undefined;
const envUrl = process.env.EXPO_PUBLIC_COMMERCE_API_URL;
const resolvedBase =
  envUrl ||
  (extraUrl && !extraUrl.includes("REPLACE_WITH") ? extraUrl : "http://10.0.2.2:8000");

export const API_BASE_URL = resolvedBase.replace(/\/+$/, "");

export class MobileApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
    query?: Record<string, string | number | boolean | string[] | undefined>;
  } = {}
): Promise<T> {
  const params = new URLSearchParams();
  if (options.query) {
    for (const [k, v] of Object.entries(options.query)) {
      if (v === undefined || v === "") continue;
      if (Array.isArray(v)) {
        v.forEach((entry) => params.append(k, entry));
      } else {
        params.set(k, String(v));
      }
    }
  }
  const qs = params.toString();
  const url = `${API_BASE_URL}${path}${qs ? `?${qs}` : ""}`;

  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.token) headers["Authorization"] = `Bearer ${options.token}`;

  const res = await fetch(url, {
    method: options.method || "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  let json: unknown = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }

  if (!res.ok) {
    const err =
      json && typeof json === "object" && "error" in json
        ? (json as { error?: { code?: string; message?: string } }).error
        : undefined;
    throw new MobileApiError(
      res.status,
      err?.code || `HTTP_${res.status}`,
      err?.message || `Request failed (${res.status}).`
    );
  }

  return json as T;
}

export const mobileApi = {
  login(email: string, password: string) {
    return request<TokenResponse>("/api/v1/auth/login", {
      method: "POST",
      body: { email, password },
    });
  },
  register(payload: {
    email: string;
    password: string;
    full_name: string;
    city?: string;
  }) {
    return request<TokenResponse>("/api/v1/auth/register", {
      method: "POST",
      body: payload,
    });
  },
  me(token: string) {
    return request<User>("/api/v1/auth/me", { token });
  },
  updateProfile(
    token: string,
    payload: Partial<{
      city: string;
      diet: string;
      allergens: string[];
      preferred_spice_level: number;
      budget_inr: number | null;
    }>
  ) {
    return request<User>("/api/v1/auth/me", {
      method: "PATCH",
      token,
      body: payload,
    });
  },
  listRestaurants(query?: {
    city?: string;
    q?: string;
    is_open?: boolean;
    limit?: number;
  }) {
    return request<{ total: number; items: Restaurant[] }>("/api/v1/restaurants", {
      query,
    });
  },
  getMenu(restaurantId: string, query?: { exclude_allergens?: string[]; veg_type?: string }) {
    return request<MenuResponse>(`/api/v1/restaurants/${encodeURIComponent(restaurantId)}/menu`, {
      query,
    });
  },
  getCart(token: string) {
    return request<Cart>("/api/v1/cart", { token });
  },
  addToCart(token: string, dishId: string, quantity = 1, replaceExisting = false) {
    return request<Cart>("/api/v1/cart/items", {
      method: "POST",
      token,
      body: {
        dish_id: dishId,
        quantity,
        replace_existing_restaurant: replaceExisting,
      },
    });
  },
  updateCartItem(token: string, itemId: string, quantity: number) {
    return request<Cart>(`/api/v1/cart/items/${encodeURIComponent(itemId)}`, {
      method: "PATCH",
      token,
      body: { quantity },
    });
  },
  listConversations(token: string) {
    return request<Array<{ id: string; title: string; created_at: string; updated_at: string }>>(
      "/api/v1/conversations",
      { token }
    );
  },
  getConversationMessages(token: string, conversationId: string) {
    return request<
      Array<{
        id: string;
        role: "user" | "assistant" | "tool";
        content: string;
        tool_trace: ChatResponse["tool_trace"] | null;
        created_at: string;
      }>
    >(`/api/v1/conversations/${encodeURIComponent(conversationId)}/messages`, { token });
  },
  clearCart(token: string) {
    return request<Cart>("/api/v1/cart", { method: "DELETE", token });
  },
  removeCartItem(token: string, itemId: string) {
    return request<Cart>(`/api/v1/cart/items/${encodeURIComponent(itemId)}`, {
      method: "DELETE",
      token,
    });
  },
  prepareOrder(token: string, coords?: { user_lat: number; user_lng: number }) {
    return request<OrderPrepareResponse>("/api/v1/orders/prepare", {
      method: "POST",
      token,
      body: coords || {},
    });
  },
  confirmOrder(
    token: string,
    payload: {
      confirmation_token: string;
      explicit_user_confirmation: boolean;
      high_value_second_confirmation: boolean;
      payment_method: "upi" | "card" | "wallet";
    }
  ) {
    return request<Order>("/api/v1/orders/confirm", {
      method: "POST",
      token,
      body: payload,
    });
  },
  listOrders(token: string) {
    return request<Order[]>("/api/v1/orders", { token });
  },
  getOrder(token: string, orderId: string) {
    return request<Order>(`/api/v1/orders/${encodeURIComponent(orderId)}`, { token });
  },
  searchDishes(query?: {
    city?: string;
    veg_type?: string;
    jain_friendly?: boolean;
    max_spice_level?: number;
    max_price_inr?: number;
    exclude_allergens?: string[];
    only_open?: boolean;
    limit?: number;
  }) {
    return request<MenuResponse["dishes"]>("/api/v1/dishes/search", { query });
  },
  getEta(restaurantId: string, query: { user_lat: number; user_lng: number }) {
    return request<{
      restaurant_id: string;
      distance_km: number;
      prep_minutes: number;
      travel_minutes: number;
      dispatch_overhead_minutes: number;
      eta_minutes: number;
    }>(`/api/v1/restaurants/${encodeURIComponent(restaurantId)}/eta`, { query });
  },
  listAddresses(token: string) {
    return request<
      Array<{
        id: string;
        label: string;
        city: string;
        address_line: string;
        lat: number;
        lng: number;
        is_default: boolean;
      }>
    >("/api/v1/auth/addresses", { token });
  },
  createAddress(
    token: string,
    payload: {
      label: string;
      city: string;
      address_line: string;
      lat: number;
      lng: number;
      is_default?: boolean;
    }
  ) {
    return request<{
      id: string;
      label: string;
      city: string;
      address_line: string;
      lat: number;
      lng: number;
      is_default: boolean;
    }>("/api/v1/auth/addresses", { method: "POST", token, body: payload });
  },
  sendChat(token: string, message: string, conversationId?: string | null) {
    return request<ChatResponse>("/api/v1/chat", {
      method: "POST",
      token,
      body: {
        message,
        conversation_id: conversationId || null,
      },
    });
  },
};
