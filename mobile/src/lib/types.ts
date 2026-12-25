export type DietType = "veg" | "egg" | "nonveg" | "jain";

export interface User {
  id: string;
  email: string;
  full_name: string;
  city: string | null;
  diet: DietType | null;
  allergens: string[];
  favorite_cuisines: string[];
  preferred_spice_level: number | null;
  budget_inr: number | null;
  role: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: User;
}

export interface Restaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: string | number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

export interface Dish {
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

export interface MenuResponse {
  restaurant: Restaurant;
  total_dishes: number;
  dishes: Dish[];
}

export interface CartItem {
  id: string;
  dish_id: string;
  dish_name: string;
  veg_type: string;
  allergens: string[];
  quantity: number;
  unit_price_inr: number;
  line_total_inr: number;
  prep_minutes: number;
}

export interface Cart {
  restaurant_id: string | null;
  restaurant_name: string | null;
  restaurant_is_open: boolean | null;
  items: CartItem[];
  subtotal_inr: number;
  delivery_fee_inr: number;
  total_inr: number;
  item_count: number;
}

export interface OrderPrepareResponse {
  confirmation_token: string;
  expires_at: string;
  restaurant_id: string;
  restaurant_name: string;
  subtotal_inr: number;
  delivery_fee_inr: number;
  total_inr: number;
  eta_minutes: number;
  requires_second_confirmation: boolean;
  high_value_threshold_inr: number;
  item_count: number;
  message: string;
}

export interface Order {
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

export interface ToolTraceItem {
  tool_name: string;
  arguments: Record<string, unknown>;
  is_error: boolean;
  blocked_by_guardrail: boolean;
  latency_ms: number;
  error_code: string | null;
}

export interface PendingConfirmationSummary {
  confirmation_token: string;
  restaurant_id: string;
  restaurant_name: string;
  subtotal_inr: number;
  delivery_fee_inr: number;
  total_inr: number;
  eta_minutes: number;
  item_count: number;
  requires_second_confirmation: boolean;
  high_value_threshold_inr: number;
  expires_at: string;
}

export interface ChatResponse {
  conversation_id: string;
  reply: string;
  provider: string;
  model: string;
  tool_trace: ToolTraceItem[];
  pending_confirmation: PendingConfirmationSummary | null;
}
