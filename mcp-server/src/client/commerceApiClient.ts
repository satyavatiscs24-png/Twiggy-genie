import type { AppConfig } from "../config.js";
import type { RequestContext } from "../auth/middleware.js";

export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: Record<string, unknown>;
  request_id?: string;
}

export class CommerceApiError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details: Record<string, unknown>;
  public readonly requestId: string;

  constructor(statusCode: number, payload: ApiErrorPayload) {
    super(payload.message);
    this.name = "CommerceApiError";
    this.statusCode = statusCode;
    this.code = payload.code;
    this.details = payload.details ?? {};
    this.requestId = payload.request_id ?? "";
  }
}

export interface RestaurantDto {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  description_is_untrusted_data?: boolean;
  lat: number;
  lng: number;
  rating: string | number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

export interface DishDto {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price_inr: number;
  prep_minutes: number;
  rating: string | number;
}

export interface RestaurantListDto {
  total: number;
  items: RestaurantDto[];
}

export interface MenuDto {
  restaurant: RestaurantDto;
  total_dishes: number;
  dishes: DishDto[];
}

export interface EtaDto {
  restaurant_id: string;
  distance_km: number;
  prep_minutes: number;
  travel_minutes: number;
  dispatch_overhead_minutes: number;
  eta_minutes: number;
}

export interface CartItemDto {
  id: string;
  dish_id: string;
  dish_name: string;
  veg_type: string;
  jain_friendly: boolean;
  allergens: string[];
  quantity: number;
  unit_price_inr: number;
  line_total_inr: number;
  prep_minutes: number;
}

export interface CartDto {
  restaurant_id: string | null;
  restaurant_name: string | null;
  restaurant_is_open: boolean | null;
  items: CartItemDto[];
  subtotal_inr: number;
  delivery_fee_inr: number;
  total_inr: number;
  item_count: number;
}

export interface OrderPrepareDto {
  confirmation_token: string;
  expires_at: string;
  restaurant_id: string;
  restaurant_name: string;
  subtotal_inr: number;
  delivery_fee_inr: number;
  total_inr: number;
  eta_minutes: number;
  requires_explicit_confirmation: boolean;
  requires_second_confirmation: boolean;
  high_value_threshold_inr: number;
  item_count: number;
  message: string;
}

export interface OrderDto {
  id: string;
  order_number: string;
  restaurant_id: string;
  restaurant_name: string | null;
  payment_method: string;
  status: string;
  subtotal_inr: number;
  delivery_fee_inr: number;
  total_inr: number;
  eta_minutes: number;
  created_at: string;
  items: Array<{
    dish_id: string;
    dish_name: string;
    quantity: number;
    unit_price_inr: number;
    line_total_inr: number;
  }>;
}

export type FetchLike = typeof fetch;

export class CommerceApiClient {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly serviceToken: string;
  private readonly fetchFn: FetchLike;

  constructor(config: AppConfig, fetchFn: FetchLike = fetch) {
    this.baseUrl = config.commerceApiBaseUrl;
    this.timeoutMs = config.commerceApiTimeoutMs;
    this.serviceToken = config.commerceApiServiceToken;
    this.fetchFn = fetchFn;
  }

  private async request<T>(
    method: string,
    path: string,
    options: {
      ctx: RequestContext;
      query?: Record<string, string | number | boolean | string[] | undefined>;
      body?: unknown;
      requireUserAuth?: boolean;
    }
  ): Promise<T> {
    if (options.requireUserAuth && !options.ctx.userAuthorization) {
      throw new CommerceApiError(401, {
        code: "UNAUTHORIZED",
        message: "Authenticated user Authorization Bearer token is required for this tool.",
        request_id: options.ctx.requestId,
      });
    }

    const url = new URL(`${this.baseUrl}${path}`);
    if (options.query) {
      for (const [key, value] of Object.entries(options.query)) {
        if (value === undefined) continue;
        if (Array.isArray(value)) {
          for (const entry of value) {
            url.searchParams.append(key, String(entry));
          }
        } else {
          url.searchParams.set(key, String(value));
        }
      }
    }

    const headers: Record<string, string> = {
      Accept: "application/json",
      "X-Request-ID": options.ctx.requestId,
    };
    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    if (this.serviceToken) {
      headers["X-Service-Token"] = this.serviceToken;
    }
    if (options.ctx.userAuthorization) {
      headers["Authorization"] = options.ctx.userAuthorization;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const init: RequestInit = {
        method,
        headers,
        signal: controller.signal,
      };
      if (options.body !== undefined) {
        init.body = JSON.stringify(options.body);
      }

      const response = await this.fetchFn(url, init);
      const text = await response.text();
      let parsed: unknown = null;
      if (text) {
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = null;
        }
      }

      if (!response.ok) {
        const errEnvelope =
          parsed && typeof parsed === "object" && "error" in parsed
            ? (parsed as { error?: ApiErrorPayload }).error
            : undefined;
        throw new CommerceApiError(
          response.status,
          errEnvelope ?? {
            code: response.status === 404 ? "NOT_FOUND" : "COMMERCE_API_ERROR",
            message: `Commerce API returned HTTP ${response.status}.`,
            request_id: options.ctx.requestId,
          }
        );
      }

      return parsed as T;
    } catch (err) {
      if (err instanceof CommerceApiError) {
        throw err;
      }
      if (err instanceof Error && err.name === "AbortError") {
        throw new CommerceApiError(504, {
          code: "UPSTREAM_TIMEOUT",
          message: "Commerce API request timed out.",
          request_id: options.ctx.requestId,
        });
      }
      throw new CommerceApiError(503, {
        code: "DEPENDENCY_UNAVAILABLE",
        message: "Unable to reach Commerce API.",
        request_id: options.ctx.requestId,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  async checkHealthLive(timeoutMs = 2000): Promise<{ ok: boolean; latencyMs: number }> {
    const start = performance.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await this.fetchFn(`${this.baseUrl}/health/live`, {
        method: "GET",
        signal: controller.signal,
      });
      return { ok: res.ok, latencyMs: Math.round((performance.now() - start) * 100) / 100 };
    } catch {
      return { ok: false, latencyMs: Math.round((performance.now() - start) * 100) / 100 };
    } finally {
      clearTimeout(timer);
    }
  }

  searchRestaurants(
    ctx: RequestContext,
    params: {
      city?: string | undefined;
      cuisine?: string | undefined;
      price_band?: number | undefined;
      is_open?: boolean | undefined;
      q?: string | undefined;
      min_rating?: number | undefined;
      limit?: number | undefined;
      offset?: number | undefined;
    }
  ): Promise<RestaurantListDto> {
    return this.request<RestaurantListDto>("GET", "/api/v1/restaurants", {
      ctx,
      query: params,
    });
  }

  getMenu(
    ctx: RequestContext,
    restaurantId: string,
    params: {
      veg_type?: string | undefined;
      jain_friendly?: boolean | undefined;
      max_spice_level?: number | undefined;
      max_price_inr?: number | undefined;
      exclude_allergens?: string[] | undefined;
      q?: string | undefined;
    }
  ): Promise<MenuDto> {
    return this.request<MenuDto>(
      "GET",
      `/api/v1/restaurants/${encodeURIComponent(restaurantId)}/menu`,
      { ctx, query: params }
    );
  }

  estimateEta(
    ctx: RequestContext,
    restaurantId: string,
    params: { user_lat: number; user_lng: number; prep_minutes?: number | undefined }
  ): Promise<EtaDto> {
    return this.request<EtaDto>(
      "GET",
      `/api/v1/restaurants/${encodeURIComponent(restaurantId)}/eta`,
      { ctx, query: params }
    );
  }

  getCart(ctx: RequestContext): Promise<CartDto> {
    return this.request<CartDto>("GET", "/api/v1/cart", {
      ctx,
      requireUserAuth: true,
    });
  }

  addToCart(
    ctx: RequestContext,
    body: {
      dish_id: string;
      quantity: number;
      override_allergen_warning: boolean;
      replace_existing_restaurant: boolean;
    }
  ): Promise<CartDto> {
    return this.request<CartDto>("POST", "/api/v1/cart/items", {
      ctx,
      body,
      requireUserAuth: true,
    });
  }

  removeFromCart(ctx: RequestContext, itemId: string): Promise<CartDto> {
    return this.request<CartDto>("DELETE", `/api/v1/cart/items/${encodeURIComponent(itemId)}`, {
      ctx,
      requireUserAuth: true,
    });
  }

  clearCart(ctx: RequestContext): Promise<CartDto> {
    return this.request<CartDto>("DELETE", "/api/v1/cart", {
      ctx,
      requireUserAuth: true,
    });
  }

  prepareOrder(
    ctx: RequestContext,
    body: {
      address_id?: string | undefined;
      user_lat?: number | undefined;
      user_lng?: number | undefined;
      max_budget_inr?: number | undefined;
    }
  ): Promise<OrderPrepareDto> {
    return this.request<OrderPrepareDto>("POST", "/api/v1/orders/prepare", {
      ctx,
      body,
      requireUserAuth: true,
    });
  }

  placeOrder(
    ctx: RequestContext,
    body: {
      confirmation_token: string;
      explicit_user_confirmation: boolean;
      high_value_second_confirmation: boolean;
      payment_method: "upi" | "card" | "wallet" | "cod";
    }
  ): Promise<OrderDto> {
    return this.request<OrderDto>("POST", "/api/v1/orders/confirm", {
      ctx,
      body,
      requireUserAuth: true,
    });
  }

  getOrderStatus(ctx: RequestContext, orderId: string): Promise<OrderDto> {
    return this.request<OrderDto>("GET", `/api/v1/orders/${encodeURIComponent(orderId)}`, {
      ctx,
      requireUserAuth: true,
    });
  }
}
