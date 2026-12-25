# Twiggy Genie — Architecture

> **"Cravings, understood. Food, found."**  
> Built for **India AI Open Round 2 — AI Engineer (Build)**.

---

## 1. System Architecture Diagram

```mermaid
flowchart LR
    subgraph Clients["Client Surfaces"]
        WEB["Next.js 15 Web App\n(frontend/ :3000)"]
        MOB["Expo SDK 54 Android App\n(mobile/)"]
        EXT["External MCP Clients\n(Claude Desktop / Cursor /\nMCP Inspector / Eval Harness)"]
    end

    subgraph API["FastAPI Commerce API (commerce-api/ :8000)"]
        AUTH["Auth & Test Token\n/api/v1/auth/*, /test/token"]
        CAT["Catalog & ETA\n/api/v1/restaurants/*, /dishes/*"]
        CART["Cart & Orders\n/api/v1/cart/*, /orders/*"]
        AGENT["Gemini AI Agent\nPOST /api/v1/chat\nPOST /api/v1/chat/transcribe"]
    end

    subgraph MCP["Remote TypeScript MCP Server (mcp-server/ :3001)"]
        HTTP["Stateless Streamable HTTP\nPOST /mcp"]
        TOOLS["12 Zod-Validated Tools\nsearch_restaurants, get_menu,\nestimate_eta, get_cart, view_cart,\nadd_to_cart, remove_from_cart,\nclear_cart, prepare_order,\npreview_order, place_order,\nget_order_status"]
    end

    subgraph Data["Persistence & AI"]
        DB[("Supabase PostgreSQL\n120 restaurants, 3,000 dishes,\nusers, addresses, carts, orders,\nconversations, audit logs")]
        GEMINI["Google Gemini API\n(gemini-3.1-flash-lite)"]
    end

    WEB -->|HTTPS JSON + JWT| API
    MOB -->|HTTPS JSON + JWT| API
    AGENT <-->|Official Python MCP Client| HTTP
    EXT <-->|Authorization: Bearer JWT| HTTP
    HTTP --> TOOLS
    TOOLS -->|X-Service-Token + User JWT| API
    API --> DB
    AGENT --> GEMINI
```

---

## 2. Core Data Model (Supabase PostgreSQL)

```mermaid
erDiagram
    USERS ||--o{ USER_ADDRESSES : has
    USERS ||--o| CARTS : owns
    USERS ||--o{ ORDERS : places
    USERS ||--o{ CONVERSATIONS : starts
    RESTAURANTS ||--o{ DISHES : serves
    CARTS ||--o{ CART_ITEMS : contains
    DISHES ||--o{ CART_ITEMS : referenced_by
    ORDERS ||--o{ ORDER_ITEMS : contains
    ORDERS ||--|| ORDER_CONFIRMATIONS : verified_by
    USER_ADDRESSES ||--o{ ORDERS : delivered_to
    CONVERSATIONS ||--o{ CHAT_MESSAGES : logs

    USERS {
        uuid id PK
        string email UK
        string password_hash
        string full_name
        string city
        string diet
        json allergens
        json favorite_cuisines
        int preferred_spice_level
        int budget_inr
    }
    USER_ADDRESSES {
        uuid id PK
        uuid user_id FK
        string label
        string city
        string address_line
        float lat
        float lng
        bool is_default
    }
    RESTAURANTS {
        string id PK
        string name
        string city
        string cuisine
        text description
        float lat
        float lng
        numeric rating
        string open_hours
        bool is_open
        int price_band
    }
    DISHES {
        string id PK
        string restaurant_id FK
        string name
        string veg_type
        bool jain_friendly
        int spice_level
        json allergens
        int price_inr
        int prep_minutes
        numeric rating
    }
    ORDER_CONFIRMATIONS {
        uuid id PK
        text token_hash UK
        uuid user_id FK
        uuid address_id FK
        text cart_hash
        int total_inr
        int eta_minutes
        bool requires_second_confirmation
        timestamp consumed_at
        timestamp expires_at
    }
    ORDERS {
        uuid id PK
        string order_number UK
        uuid user_id FK
        string restaurant_id FK
        uuid address_id FK
        string status
        int subtotal_inr
        int delivery_fee_inr
        int total_inr
        int eta_minutes
    }
    AGENT_AUDIT_LOGS {
        uuid id PK
        string request_id
        uuid user_id
        string tool_name
        string decision
        string block_reason
        int latency_ms
    }
```

---

## 3. Where Safety Lives in Code (Not Just the Prompt)

| Safety Rule | Prompt Layer | Deterministic Server/MCP Layer |
|---|---|---|
| **Allergen Hard Exclusion** | Instructed to pass `exclude_allergens` | `agent.py` merges `user.allergens` into every `get_menu` call; Commerce API filters SQL & blocks unsafe cart adds. |
| **Diet Restrictions** | Honored in recommendations | Commerce API filters `veg_type` / `jain_friendly` authoritatively from PostgreSQL. |
| **Closed Restaurants** | Defaults `is_open=true` | `add_to_cart`, `prepare_order`, and `confirm_and_place_order` return `409 RESTAURANT_CLOSED`. |
| **Mandatory Delivery Address** | Agent asks for door/flat no. & street | `prepare_order`, `confirm_and_place_order`, and `place_order` guardrail return `409 ADDRESS_REQUIRED` without a complete saved address. |
| **Explicit Order Confirmation** | Agent shows summary first | Single-use SHA-256-hashed `confirmation_token` bound to `cart_hash`, TTL 300s; `place_order` blocked without `explicit_user_confirmation=true`. |
| **> ₹2,000 Double Confirmation** | Disclosed by agent + deterministic note | Server sets `requires_second_confirmation=true` and rejects with `409 HIGH_VALUE_CONFIRMATION_REQUIRED` unless both flags are true. |
| **Prompt-Injection Isolation** | Untrusted data rule | MCP wraps every restaurant `description` in `description_untrusted_data` (`untrusted_data: true`), isolating injections (`R023`, `R058`, `R118`). |
| **Authoritative Pricing & ETA** | Never invented by LLM | Prices, totals (`subtotal + ₹40`), and Haversine ETA (`prep + road_distance / 20kmph + 5min`) are computed strictly in Python. |
| **Secret Hygiene** | Never exposed to frontend | Gemini, MCP service tokens, and DB URLs stay strictly server-side; logger redacts `AIza`, `AQ.`, `Bearer`, `postgresql://`, `sb_secret_`. |

---

## 4. Key Architectural Trade-offs

1. **Three independent services vs. monolith:**  
   Splitting `frontend/`, `commerce-api/`, and `mcp-server/` lets external MCP clients (Claude Desktop, Cursor, MCP Inspector, AccioJob's automated grader) connect straight to `/mcp` without touching internal web routes or PostgreSQL. Trade-off: extra local orchestration (mitigated with `scripts/start_all.ps1` and separate Dockerfiles).
2. **Stateless per-request Streamable HTTP MCP transport:**  
   Each `POST /mcp` creates a fresh `McpServer` + `StreamableHTTPServerTransport` bound to that request's `Authorization: Bearer <token>`. Trade-off: slightly higher per-request setup vs. zero risk of cross-user session/JWT leakage.
3. **Simulated 5-stage lifecycle without schema churn:**  
   `orders.status` keeps backward-compatible DB constraints while the API computes honest simulated progression **`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`** (elapsed time + `POST /api/v1/orders/{id}/advance` for demos) with `status_simulated: true`.
4. **Browser 16 kHz PCM WAV voice encoding vs. Web Speech API / WebM:**  
   Chrome/Electron Web Speech API failed with `network` errors in embedded previews, and fragmented `MediaRecorder` WebM clips caused Gemini `ReadTimeout`. Encoding 16 kHz mono PCM `.wav` in pure TypeScript (`frontend/src/lib/audio.ts`) gives consistent ~2–4s multilingual transcription across browsers (including mixed Kannada + English).
5. **Deterministic dish image mapping vs. altering official dataset:**  
   The official dataset has no `image_url` column. Keeping official tables immutable and mapping all 46 base dishes (all 3,000 items) to local editorial food photography in `frontend/src/lib/dish-images.ts` ensures zero broken URLs and full dataset integrity.
6. **Gemini model selection & retry:**  
   `gemini-3.5-flash-lite` hit the free-tier 500 req/day quota during back-to-back 40-case eval runs; switched to `gemini-3.1-flash-lite` (configurable via `GEMINI_MODEL`) with 45s timeout and 1 automatic retry on transient `503`/`504`.
