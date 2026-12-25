import { z } from "zod";

export const restaurantIdSchema = z
  .string()
  .trim()
  .regex(/^R\d{3}$/, "Restaurant ID must match official format R001..R120.");

export const dishIdSchema = z
  .string()
  .trim()
  .regex(/^D\d{4}$/, "Dish ID must match official format D0001..D3000.");

export const uuidSchema = z.string().trim().uuid("Expected a valid UUID.");

export const allergenSchema = z.enum([
  "dairy",
  "egg",
  "gluten",
  "peanut",
  "shellfish",
  "soy",
  "tree_nut",
]);

export const searchRestaurantsInputSchema = z.object({
  city: z.string().trim().min(1).max(64).optional(),
  cuisine: z.string().trim().min(1).max(64).optional(),
  price_band: z.number().int().min(1).max(4).optional(),
  is_open: z.boolean().optional(),
  q: z.string().trim().min(1).max(120).optional(),
  min_rating: z.number().min(0).max(5).optional(),
  limit: z.number().int().min(1).max(120).default(20),
  offset: z.number().int().min(0).default(0),
});

export const getMenuInputSchema = z.object({
  restaurant_id: restaurantIdSchema,
  veg_type: z.enum(["veg", "egg", "nonveg"]).optional(),
  jain_friendly: z.boolean().optional(),
  max_spice_level: z.number().int().min(0).max(5).optional(),
  max_price_inr: z.number().int().positive().optional(),
  exclude_allergens: z.array(allergenSchema).max(7).default([]),
  q: z.string().trim().min(1).max(120).optional(),
});

export const estimateEtaInputSchema = z.object({
  restaurant_id: restaurantIdSchema,
  user_lat: z.number().min(-90).max(90),
  user_lng: z.number().min(-180).max(180),
  prep_minutes: z.number().int().min(1).max(180).optional(),
});

export const getCartInputSchema = z.object({});

export const addToCartInputSchema = z.object({
  dish_id: dishIdSchema,
  quantity: z.number().int().min(1).max(25).default(1),
  override_allergen_warning: z.boolean().default(false),
  replace_existing_restaurant: z.boolean().default(false),
});

export const removeFromCartInputSchema = z.object({
  item_id: uuidSchema,
});

export const clearCartInputSchema = z.object({});

export const prepareOrderInputSchema = z.object({
  address_id: uuidSchema.optional(),
  user_lat: z.number().min(-90).max(90).optional(),
  user_lng: z.number().min(-180).max(180).optional(),
  max_budget_inr: z.number().int().positive().optional(),
});

export const placeOrderInputSchema = z.object({
  confirmation_token: z
    .string()
    .trim()
    .min(10, "A valid confirmation token from prepare_order is required.")
    .max(128),
  explicit_user_confirmation: z.boolean(),
  high_value_second_confirmation: z.boolean().default(false),
  payment_method: z.enum(["upi", "card", "wallet", "cod"]).default("upi"),
});

export const getOrderStatusInputSchema = z.object({
  order_id: uuidSchema,
});
