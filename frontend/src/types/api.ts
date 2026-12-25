export type DietType = "veg" | "egg" | "nonveg" | "jain";

export type KnownAllergen =
  | "dairy"
  | "egg"
  | "gluten"
  | "peanut"
  | "shellfish"
  | "soy"
  | "tree_nut";

export const ALL_ALLERGENS: KnownAllergen[] = [
  "dairy",
  "egg",
  "gluten",
  "peanut",
  "shellfish",
  "soy",
  "tree_nut",
];

export const OFFICIAL_CITIES = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Chennai",
  "Pune",
] as const;

export const OFFICIAL_CUISINES = [
  "Biryani",
  "North Indian",
  "South Indian",
  "Street Food",
  "Chinese",
  "Healthy",
  "Seafood",
  "Desserts",
] as const;

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
    request_id?: string;
  };
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  city: string | null;
  diet: DietType | null;
  allergens: KnownAllergen[];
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

export interface Address {
  id: string;
  label: string;
  city: string;
  address_line: string;
  lat: number;
  lng: number;
  is_default: boolean;
}

export interface Restaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  description_is_untrusted_data: boolean;
  lat: number;
  lng: number;
  rating: string | number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

export interface RestaurantListResponse {
  total: number;
  items: Restaurant[];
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

export interface EtaResponse {
  restaurant_id: string;
  distance_km: number;
  prep_minutes: number;
  travel_minutes: number;
  dispatch_overhead_minutes: number;
  eta_minutes: number;
}

export interface CartItem {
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
  requires_explicit_confirmation: boolean;
  requires_second_confirmation: boolean;
  high_value_threshold_inr: number;
  item_count: number;
  message: string;
}

export interface OrderItem {
  dish_id: string;
  dish_name: string;
  quantity: number;
  unit_price_inr: number;
  line_total_inr: number;
}

export interface Order {
  id: string;
  order_number: string;
  restaurant_id: string;
  restaurant_name: string | null;
  payment_method: string;
  status: "confirmed" | "preparing" | "out_for_delivery" | "delivered" | "cancelled";
  subtotal_inr: number;
  delivery_fee_inr: number;
  total_inr: number;
  eta_minutes: number;
  created_at: string;
  items: OrderItem[];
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

export interface ConversationSummary {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface ChatMessageRecord {
  id: string;
  role: "user" | "assistant" | "tool";
  content: string;
  tool_trace: ToolTraceItem[] | null;
  created_at: string;
}
