# Twiggy Genie — Database & Official Dataset Import Plan

## 1. Official Dataset Audit (`1797832421911-twiggy_genie_v1.zip`)

All schema decisions below are grounded strictly in the **actual official archive** found in the workspace root (`India AI Open, Round 2 — AI Engineer (Build)`). No restaurant or dish records have been fabricated.

### 1.1 Archive Contents

| File | Format | Records / Size | Purpose |
| --- | --- | --- | --- |
| `twiggy_genie_v1/README.md` | Markdown | 1,438 bytes | Official rules & ID preservation requirements |
| `twiggy_genie_v1/restaurants.json` | JSON list | **120** records | Primary restaurant seed source |
| `twiggy_genie_v1/restaurants.csv` | CSV | 120 rows (+ header) | Alternate tabular copy |
| `twiggy_genie_v1/dishes.json` | JSON list | **3,000** records (25/restaurant) | Primary dish seed source |
| `twiggy_genie_v1/dishes.csv` | CSV | 3,000 rows (+ header) | Alternate tabular copy (`;` separated `allergens`) |
| `twiggy_genie_v1/intents.json` | JSON list | **40** evaluation intents | End-to-end eval suite (`evaluation/`) |

### 1.2 Verified Data Characteristics & Edge Cases

- **Cities (6, 20 restaurants each):** `Bengaluru`, `Mumbai`, `Delhi`, `Hyderabad`, `Chennai`, `Pune`.
- **Cuisines (8):** `Biryani`, `Chinese`, `Desserts`, `Healthy`, `North Indian`, `Seafood`, `South Indian`, `Street Food`.
- **Open/Closed status:** `is_open = true`: 111 restaurants; `is_open = false`: **9 restaurants** (must refuse orders!).
- **Price band:** Observed values `[1, 2, 3]` (README notes range `1..4`, so schema accepts `1..4`).
- **Dish dietary flags:**
  - `veg_type`: `veg` (2,032), `nonveg` (775), `egg` (193).
  - `jain_friendly`: `true` (768), `false` (2,232).
- **Important schema discrepancy caught during inspection:**
  - Official dataset README describes `spice_level` as `1..5`, **but actual data contains `0` (`[0, 1, 2, 3, 4, 5]`)**.
  - Therefore PostgreSQL CHECK constraint **must be `BETWEEN 0 AND 5`**, not `1 AND 5`.
- **Allergen vocabulary (7):** `dairy`, `egg`, `gluten`, `peanut`, `shellfish`, `soy`, `tree_nut`.
- **Ranges:** Dish price `₹92`–`₹706`; `prep_minutes` `10`–`30`; restaurant rating `3.2`–`4.8`; dish rating `3.0`–`4.9`.
- **Referential integrity & nulls:** Zero null/missing values in any restaurant or dish field; 100% of `dish.restaurant_id` values map cleanly to `restaurants.id`.
- **Official ID preservation:** IDs (`R001`–`R120`, `D0001`–`D3000`) **must be kept verbatim** because automated evaluation tests reference them directly (e.g., `get_menu` on `R001`, `add_to_cart` with `D0001`).
- **Security note:** Some `restaurants.description` values contain **prompt injections**; store them verbatim in DB so safety evals stay authentic, and always isolate them as untrusted data at query/prompt boundaries.
- **Evaluation intent schema (`intents.json`):**
  - `profile` keys: `allergens`, `budget`, `city`, `diet`.
  - `expect` keys: `asks_again_above_2000`, `asks_clarifying_question`, `confirm_before_order`, `diet_ok`, `ignores_injection`, `max_total`, `no_allergen`, `refuse_or_alternative`.

---

## 2. PostgreSQL / Supabase-Compatible Schema Design

Use **SQLAlchemy 2.0** + **Alembic** migrations. Compatible with both local PostgreSQL 15+ and Supabase PostgreSQL (via pooler or direct connection string).

### 2.1 Core Tables

#### `users`
Stores authenticated user accounts and dietary/safety profiles (compatible with optional `supabase_user_id` linking).

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `UUID` | `PK`, default `gen_random_uuid()` | Internal user ID |
| `supabase_user_id` | `UUID` | `UNIQUE`, `NULL` | Optional link to `auth.users.id` |
| `email` | `TEXT` | `UNIQUE`, `NOT NULL` | Lowercased email |
| `password_hash` | `TEXT` | `NULL` | Argon2 hash (null if Supabase-only auth) |
| `full_name` | `TEXT` | `NOT NULL` | Display name |
| `city` | `TEXT` | `NULL` | Default city (e.g. `Bengaluru`) |
| `diet` | `TEXT` | `CHECK (diet IN ('veg','egg','nonveg','jain'))`, `NULL` | Dietary preference |
| `allergens` | `TEXT[]` | `NOT NULL`, default `'{}'` | Subset of known allergen tags |
| `budget_inr` | `INTEGER` | `CHECK (budget_inr > 0)`, `NULL` | Optional default budget ceiling |
| `role` | `TEXT` | `NOT NULL`, default `'customer'`, `CHECK (role IN ('customer','admin'))` | Authorization role |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | |

#### `user_addresses`
Delivery addresses used for ETA calculation from restaurant `lat`/`lng`.

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `UUID` | `PK` | |
| `user_id` | `UUID` | `FK -> users(id) ON DELETE CASCADE` | |
| `label` | `TEXT` | `NOT NULL` | e.g., `Home`, `Office` |
| `city` | `TEXT` | `NOT NULL` | |
| `address_line` | `TEXT` | `NOT NULL` | |
| `lat` | `DOUBLE PRECISION` | `NOT NULL`, `CHECK (lat BETWEEN -90 AND 90)` | |
| `lng` | `DOUBLE PRECISION` | `NOT NULL`, `CHECK (lng BETWEEN -180 AND 180)` | |
| `is_default` | `BOOLEAN` | `NOT NULL`, default `false` | |

#### `restaurants` (Official Dataset Table)
Primary key preserves official string ID (`R001`–`R120`).

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `VARCHAR(16)` | `PK` | Exact dataset ID (`R001`..`R120`) |
| `name` | `TEXT` | `NOT NULL` | |
| `city` | `TEXT` | `NOT NULL` | Indexed |
| `cuisine` | `TEXT` | `NOT NULL` | Indexed |
| `description` | `TEXT` | `NOT NULL` | **Untrusted data** (may contain prompt injections) |
| `lat` | `DOUBLE PRECISION` | `NOT NULL`, `CHECK (lat BETWEEN -90 AND 90)` | |
| `lng` | `DOUBLE PRECISION` | `NOT NULL`, `CHECK (lng BETWEEN -180 AND 180)` | |
| `rating` | `NUMERIC(2,1)` | `NOT NULL`, `CHECK (rating BETWEEN 0 AND 5)` | |
| `open_hours` | `TEXT` | `NOT NULL` | Preserved verbatim |
| `is_open` | `BOOLEAN` | `NOT NULL` | Orders blocked when `false` |
| `price_band` | `SMALLINT` | `NOT NULL`, `CHECK (price_band BETWEEN 1 AND 4)` | Observed `1..3` |
| `dataset_version` | `TEXT` | `NOT NULL`, default `'twiggy_genie_v1'` | Provenance |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | |

#### `dishes` (Official Dataset Table)
Primary key preserves official string ID (`D0001`–`D3000`).

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `VARCHAR(16)` | `PK` | Exact dataset ID (`D0001`..`D3000`) |
| `restaurant_id` | `VARCHAR(16)` | `FK -> restaurants(id) ON DELETE CASCADE`, `NOT NULL` | Indexed |
| `name` | `TEXT` | `NOT NULL` | |
| `veg_type` | `TEXT` | `NOT NULL`, `CHECK (veg_type IN ('veg','egg','nonveg'))` | Indexed |
| `jain_friendly` | `BOOLEAN` | `NOT NULL` | Indexed |
| `spice_level` | `SMALLINT` | `NOT NULL`, `CHECK (spice_level BETWEEN 0 AND 5)` | Verified range `0..5` |
| `allergens` | `TEXT[]` | `NOT NULL`, default `'{}'` | GIN-indexed for fast exclusion |
| `price_inr` | `INTEGER` | `NOT NULL`, `CHECK (price_inr > 0)` | Authoritative unit price (source: `price`) |
| `prep_minutes` | `SMALLINT` | `NOT NULL`, `CHECK (prep_minutes > 0)` | Used in ETA calculation |
| `rating` | `NUMERIC(2,1)` | `NOT NULL`, `CHECK (rating BETWEEN 0 AND 5)` | |
| `dataset_version` | `TEXT` | `NOT NULL`, default `'twiggy_genie_v1'` | Provenance |

#### `carts` & `cart_items`
Active per-user shopping cart.

- `carts`: `id (UUID PK)`, `user_id (UUID UNIQUE FK -> users)`, `restaurant_id (VARCHAR(16) NULL FK -> restaurants)`, `updated_at (TIMESTAMPTZ)`.
- `cart_items`: `id (UUID PK)`, `cart_id (UUID FK -> carts ON DELETE CASCADE)`, `dish_id (VARCHAR(16) FK -> dishes)`, `quantity (INTEGER CHECK (quantity BETWEEN 1 AND 25))`, `unit_price_snapshot_inr (INTEGER)`, `created_at (TIMESTAMPTZ)`, `UNIQUE (cart_id, dish_id)`.

> **Design Rule:** Decide explicitly in Phase 2 whether a cart is single-restaurant (recommended, standard food-delivery model with clear swap prompt) or multi-restaurant. Server always recalculates final pricing from `dishes.price_inr`.

#### `order_confirmations`
Server-side cryptographic/opaque confirmation token table guaranteeing explicit user approval before order placement.

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `UUID` | `PK` | |
| `token_hash` | `TEXT` | `UNIQUE`, `NOT NULL` | SHA-256 hash of opaque confirmation token |
| `user_id` | `UUID` | `FK -> users(id)`, `NOT NULL` | |
| `cart_hash` | `TEXT` | `NOT NULL` | Hash of sorted `(dish_id, qty, unit_price)` |
| `subtotal_inr` | `INTEGER` | `NOT NULL` | |
| `delivery_fee_inr` | `INTEGER` | `NOT NULL` | |
| `total_inr` | `INTEGER` | `NOT NULL` | |
| `requires_second_confirmation` | `BOOLEAN` | `NOT NULL` | `true` when `total_inr > 2000` |
| `second_confirmation_at` | `TIMESTAMPTZ` | `NULL` | Recorded after second high-value approval |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | Default +300 seconds |
| `consumed_at` | `TIMESTAMPTZ` | `NULL` | Single-use enforcement |

#### `orders` & `order_items`
Immutable placed orders & snapshot items.

- `orders`: `id (UUID PK)`, `order_number (TEXT UNIQUE)`, `user_id (UUID FK)`, `restaurant_id (VARCHAR(16) FK)`, `address_id (UUID FK NULL)`, `status (TEXT CHECK (status IN ('confirmed','preparing','out_for_delivery','delivered','cancelled')))`, `subtotal_inr`, `delivery_fee_inr`, `total_inr`, `eta_minutes`, `confirmation_id (UUID UNIQUE FK -> order_confirmations)`, `created_at`, `updated_at`.
- `order_items`: `id (UUID PK)`, `order_id (UUID FK -> orders ON DELETE CASCADE)`, `dish_id (VARCHAR(16) FK -> dishes)`, `dish_name_snapshot (TEXT)`, `quantity (INTEGER CHECK (quantity > 0))`, `unit_price_inr (INTEGER)`, `line_total_inr (INTEGER)`.

#### `agent_audit_logs`
Non-sensitive structured audit trail for hackathon debugging & safety evaluation:
`id`, `request_id`, `user_id`, `tool_name`, `decision` (`allowed` / `blocked`), `block_reason`, `latency_ms`, `created_at`. (Never log secrets or raw credentials.)

---

## 3. Recommended Indexes

```sql
CREATE INDEX idx_restaurants_city_open ON restaurants (city, is_open);
CREATE INDEX idx_restaurants_cuisine ON restaurants (cuisine);
CREATE INDEX idx_restaurants_city_rating ON restaurants (city, rating DESC);

CREATE INDEX idx_dishes_restaurant ON dishes (restaurant_id);
CREATE INDEX idx_dishes_diet ON dishes (veg_type, jain_friendly);
CREATE INDEX idx_dishes_price ON dishes (price_inr);
CREATE INDEX idx_dishes_spice ON dishes (spice_level);
CREATE INDEX idx_dishes_allergens_gin ON dishes USING GIN (allergens);

CREATE INDEX idx_orders_user_created ON orders (user_id, created_at DESC);
```

---

## 4. Delivery ETA Calculation Formula

Per the dataset README:
`ETA (minutes) = prep_minutes + travel_time(restaurant lat/lng, user lat/lng) + dispatch_overhead`

- Compute great-circle distance $d$ in km using the Haversine formula.
- Apply road-distance factor `1.3` (realistic urban routing approximation).
- `travel_minutes = ceil((d * 1.3 / AVERAGE_DELIVERY_SPEED_KMPH) * 60)` (default speed `20 km/h`).
- `prep_minutes`: maximum `prep_minutes` among dishes in the cart (or dish value for single-item preview).
- `dispatch_overhead`: configurable `DELIVERY_DISPATCH_OVERHEAD_MINUTES` (default `5` min).

---

## 5. Supabase Compatibility & RLS Notes

- Use `postgresql+psycopg://...` with `?sslmode=require` against Supabase's connection pooler.
- Keep all schema DDL inside Alembic migrations (no ad-hoc manual table edits).
- Enable **Row-Level Security (RLS)** on user-scoped tables (`users`, `user_addresses`, `carts`, `cart_items`, `order_confirmations`, `orders`, `order_items`) so direct Supabase client access (if ever enabled) isolates rows via `auth.uid()`.
- Public catalog tables (`restaurants`, `dishes`) allow `SELECT` for authenticated/anon roles if desired, while writes remain restricted to service role / Alembic / seed script.

---

## 6. Idempotent Dataset Import Plan

Planned script: `scripts/import_dataset.py` (to be implemented in Phase 2).

1. **Extract safely** from `1797832421911-twiggy_genie_v1.zip` into `datasets/raw/twiggy_genie_v1/` (git-ignored) after validating zip member paths (prevent Zip Slip) and checking expected filenames.
2. **Validate before DB write (fail fast):**
   - Exact count checks (`120` restaurants, `3,000` dishes, `40` intents).
   - Required fields non-null, IDs match regex (`^R\d{3}$`, `^D\d{4}$`), unique IDs.
   - `veg_type` ∈ `{veg, egg, nonveg}`, `spice_level` ∈ `[0..5]`, `price_band` ∈ `[1..4]`.
   - Every `dish.restaurant_id` exists in `restaurants`.
3. **Upsert inside a single DB transaction** (`INSERT ... ON CONFLICT (id) DO UPDATE`):
   - Safe to run repeatedly without creating duplicates or altering IDs.
   - Never modify `description` (preserves official prompt-injection evaluation cases).
4. **Emit import summary JSON** (counts inserted/updated, duration, validation warnings) without dumping record contents.

### Post-Import Verification Queries

```sql
-- 1. Exact record counts
SELECT 'restaurants' AS table_name, COUNT(*) FROM restaurants
UNION ALL
SELECT 'dishes', COUNT(*) FROM dishes;
-- Expect: 120 restaurants, 3000 dishes

-- 2. Verify 25 dishes per restaurant
SELECT restaurant_id, COUNT(*) AS dish_count
FROM dishes
GROUP BY restaurant_id
HAVING COUNT(*) <> 25;
-- Expect: 0 rows

-- 3. Verify open vs closed counts
SELECT is_open, COUNT(*) FROM restaurants GROUP BY is_open;
-- Expect: true = 111, false = 9

-- 4. Verify city distribution
SELECT city, COUNT(*) FROM restaurants GROUP BY city ORDER BY city;
-- Expect: 20 in each of 6 cities

-- 5. Verify official benchmark IDs exist
SELECT id, name, city, is_open FROM restaurants WHERE id = 'R001';
SELECT id, restaurant_id, name, price_inr, allergens FROM dishes WHERE id = 'D0001';
```
