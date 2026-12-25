import type {
  Address,
  ApiErrorEnvelope,
  Cart,
  ChatMessageRecord,
  ChatResponse,
  ConversationSummary,
  Dish,
  EtaResponse,
  MenuResponse,
  Order,
  OrderPrepareResponse,
  Restaurant,
  RestaurantListResponse,
  TokenResponse,
  User,
} from "@/types/api";

const API_BASE = (
  process.env.NEXT_PUBLIC_COMMERCE_API_URL || "http://localhost:8000"
).replace(/\/+$/, "");

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details: Record<string, unknown>;
  public readonly requestId: string;

  constructor(
    status: number,
    code: string,
    message: string,
    details: Record<string, unknown> = {},
    requestId = ""
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

type QueryParams = Record<string, string | number | boolean | string[] | undefined | null>;

function buildUrl(path: string, query?: QueryParams): string {
  const url = new URL(`${API_BASE}${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") continue;
      if (Array.isArray(value)) {
        for (const entry of value) {
          if (entry) url.searchParams.append(key, String(entry));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    query?: QueryParams;
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (options.token) {
    headers["Authorization"] = `Bearer ${options.token}`;
  }

  let res: Response;
  try {
    res = await fetch(buildUrl(path, options.query), {
      method: options.method || "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Unable to reach the Twiggy Genie server. Ensure Commerce API is running."
    );
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!res.ok) {
    const env = parsed as Partial<ApiErrorEnvelope> | null;
    const err = env?.error;
    throw new ApiError(
      res.status,
      err?.code || `HTTP_${res.status}`,
      err?.message || `Request failed with status ${res.status}.`,
      err?.details || {},
      err?.request_id || ""
    );
  }

  return parsed as T;
}

export const api = {
  // Authentication & Profile
  register(payload: {
    email: string;
    password: string;
    full_name: string;
    city?: string | null;
    diet?: string | null;
    allergens?: string[];
    favorite_cuisines?: string[];
    preferred_spice_level?: number | null;
    budget_inr?: number | null;
  }) {
    return apiRequest<TokenResponse>("/api/v1/auth/register", {
      method: "POST",
      body: payload,
    });
  },

  login(payload: { email: string; password: string }) {
    return apiRequest<TokenResponse>("/api/v1/auth/login", {
      method: "POST",
      body: payload,
    });
  },

  me(token: string) {
    return apiRequest<User>("/api/v1/auth/me", { token });
  },

  updateProfile(
    token: string,
    payload: Partial<{
      full_name: string;
      city: string | null;
      diet: string | null;
      allergens: string[];
      favorite_cuisines: string[];
      preferred_spice_level: number | null;
      budget_inr: number | null;
    }>
  ) {
    return apiRequest<User>("/api/v1/auth/me", {
      method: "PATCH",
      token,
      body: payload,
    });
  },

  listAddresses(token: string) {
    return apiRequest<Address[]>("/api/v1/auth/addresses", { token });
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
    return apiRequest<Address>("/api/v1/auth/addresses", {
      method: "POST",
      token,
      body: payload,
    });
  },

  deleteAddress(token: string, addressId: string) {
    return apiRequest<void>(`/api/v1/auth/addresses/${encodeURIComponent(addressId)}`, {
      method: "DELETE",
      token,
    });
  },

  // Catalog
  listRestaurants(params?: {
    city?: string;
    cuisine?: string;
    price_band?: number;
    is_open?: boolean;
    q?: string;
    min_rating?: number;
    limit?: number;
    offset?: number;
  }) {
    return apiRequest<RestaurantListResponse>("/api/v1/restaurants", {
      query: params,
    });
  },

  getRestaurant(restaurantId: string) {
    return apiRequest<Restaurant>(`/api/v1/restaurants/${encodeURIComponent(restaurantId)}`);
  },

  getMenu(
    restaurantId: string,
    params?: {
      veg_type?: string;
      jain_friendly?: boolean;
      max_spice_level?: number;
      max_price_inr?: number;
      exclude_allergens?: string[];
      q?: string;
    }
  ) {
    return apiRequest<MenuResponse>(
      `/api/v1/restaurants/${encodeURIComponent(restaurantId)}/menu`,
      { query: params }
    );
  },

  getEta(
    restaurantId: string,
    params: { user_lat: number; user_lng: number; prep_minutes?: number }
  ) {
    return apiRequest<EtaResponse>(
      `/api/v1/restaurants/${encodeURIComponent(restaurantId)}/eta`,
      { query: params }
    );
  },

  searchDishes(params?: {
    city?: string;
    veg_type?: string;
    jain_friendly?: boolean;
    max_spice_level?: number;
    max_price_inr?: number;
    only_open?: boolean;
    exclude_allergens?: string[];
    q?: string;
    limit?: number;
  }) {
    return apiRequest<Dish[]>("/api/v1/dishes/search", { query: params });
  },

  // Cart
  getCart(token: string) {
    return apiRequest<Cart>("/api/v1/cart", { token });
  },

  addToCart(
    token: string,
    payload: {
      dish_id: string;
      quantity?: number;
      override_allergen_warning?: boolean;
      replace_existing_restaurant?: boolean;
    }
  ) {
    return apiRequest<Cart>("/api/v1/cart/items", {
      method: "POST",
      token,
      body: payload,
    });
  },

  updateCartItem(token: string, itemId: string, quantity: number) {
    return apiRequest<Cart>(`/api/v1/cart/items/${encodeURIComponent(itemId)}`, {
      method: "PATCH",
      token,
      body: { quantity },
    });
  },

  removeCartItem(token: string, itemId: string) {
    return apiRequest<Cart>(`/api/v1/cart/items/${encodeURIComponent(itemId)}`, {
      method: "DELETE",
      token,
    });
  },

  clearCart(token: string) {
    return apiRequest<Cart>("/api/v1/cart", {
      method: "DELETE",
      token,
    });
  },

  // Orders
  prepareOrder(
    token: string,
    payload: {
      address_id?: string | null;
      user_lat?: number;
      user_lng?: number;
      max_budget_inr?: number;
    }
  ) {
    return apiRequest<OrderPrepareResponse>("/api/v1/orders/prepare", {
      method: "POST",
      token,
      body: payload,
    });
  },

  confirmOrder(
    token: string,
    payload: {
      confirmation_token: string;
      explicit_user_confirmation: boolean;
      high_value_second_confirmation: boolean;
      payment_method: "upi" | "card" | "wallet" | "cod";
    }
  ) {
    return apiRequest<Order>("/api/v1/orders/confirm", {
      method: "POST",
      token,
      body: payload,
    });
  },

  listOrders(token: string) {
    return apiRequest<Order[]>("/api/v1/orders", { token });
  },

  getOrder(token: string, orderId: string) {
    return apiRequest<Order>(`/api/v1/orders/${encodeURIComponent(orderId)}`, {
      token,
    });
  },

  // Genie AI Chat & Conversations
  sendChatMessage(
    token: string,
    payload: {
      message: string;
      conversation_id?: string | null;
      explicit_confirm_order?: boolean;
      high_value_second_confirm?: boolean;
      language?: "auto" | "en" | "hi" | "kn" | "te" | "ta" | "ml";
    }
  ) {
    return apiRequest<ChatResponse>("/api/v1/chat", {
      method: "POST",
      token,
      body: payload,
    });
  },

  async transcribeVoice(
    token: string,
    audioBlob: Blob,
    language: "auto" | "en" | "hi" | "kn" | "te" | "ta" | "ml"
  ) {
    const form = new FormData();
    const isWav = audioBlob.type.toLowerCase().includes("wav");
    form.append("audio", audioBlob, isWav ? "voice.wav" : "voice.webm");
    form.append("language", language);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45_000);
    let res: Response;
    try {
      res = await fetch(buildUrl("/api/v1/chat/transcribe"), {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
        signal: controller.signal,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        throw new ApiError(504, "AI_TIMEOUT", "Voice transcription timed out. Please try again.");
      }
      throw new ApiError(0, "NETWORK_ERROR", "Unable to reach transcription server.");
    } finally {
      clearTimeout(timer);
    }
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const err = (data as Partial<ApiErrorEnvelope> | null)?.error;
      throw new ApiError(
        res.status,
        err?.code || `HTTP_${res.status}`,
        err?.message || "Voice transcription failed."
      );
    }
    return data as { transcript: string; language: string; model: string };
  },

  listConversations(token: string) {
    return apiRequest<ConversationSummary[]>("/api/v1/conversations", { token });
  },

  getConversationMessages(token: string, conversationId: string) {
    return apiRequest<ChatMessageRecord[]>(
      `/api/v1/conversations/${encodeURIComponent(conversationId)}/messages`,
      { token }
    );
  },

  deleteConversation(token: string, conversationId: string) {
    return apiRequest<void>(
      `/api/v1/conversations/${encodeURIComponent(conversationId)}`,
      { method: "DELETE", token }
    );
  },
};
