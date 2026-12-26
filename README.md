# Twiggy Genie — AI Food Ordering Over Remote MCP

> **"Cravings, understood. Food, found."**  
> Submission for **India AI Open Round 2 — AI Engineer (Build)**.

Twiggy Genie is a production-structured, multi-service conversational food ordering platform built on the official 120-restaurant, 3,000-dish dataset. Any MCP-capable assistant — or Twiggy's own multilingual Gemini web agent — can safely discover dishes, enforce hard dietary/allergen/budget/address rules, manage carts, and place orders with explicit server-issued confirmation tokens (including **double confirmation above ₹2,000**).

See **[ARCHITECTURE.md](ARCHITECTURE.md)** for system diagrams, ER data model, guardrails matrix, and engineering trade-offs.

---

## Live Architecture (3 Independent Services)

| Service | Folder | Tech | Production URL | Local URL |
|---|---|---|---|---|
| **Web Frontend** | `frontend/` | Next.js 15, React 19, TypeScript, Tailwind CSS | https://twiggy-genie-gilt-sigma.vercel.app | `http://localhost:3000` |
| **Commerce API** | `commerce-api/` | Python 3.12+/FastAPI, SQLAlchemy 2.0, Pydantic v2, PostgreSQL | https://twiggy-genie-kihy.onrender.com | `http://127.0.0.1:8000` |
| **Remote MCP Server** | `mcp-server/` | TypeScript, `@modelcontextprotocol/sdk`, Streamable HTTP, Zod | https://twiggy-genie-1-wjzg.onrender.com/mcp | `http://127.0.0.1:3001/mcp` |
| **Android App** *(companion)* | `mobile/` | Expo SDK 54, Expo Router, React Native, EAS APK config | Shared API backend | — |

> **Free-tier note:** Render free services spin down after 15 minutes of inactivity (~50s wake latency). Hit `/health/ready` on both Render URLs to warm them instantly:
> - Commerce API: `https://twiggy-genie-kihy.onrender.com/health/ready`
> - MCP Server: `https://twiggy-genie-1-wjzg.onrender.com/health/ready`

- Official dataset archive (`1797832421911-twiggy_genie_v1.zip`) is preserved untouched and imported idempotently into PostgreSQL (`120` restaurants: `111` open, `9` closed; `3,000` dishes; `6` cities).

---

## Required Contract & MCP Tools

### Automated Evaluation Test Token
- **`POST /test/token`** (alias: `POST /api/v1/test/token`)
- Request body:
  ```json
  { "diet": "veg", "allergens": ["peanut"], "city": "Bengaluru", "budget": 300 }
  ```
- Creates an isolated test user (with a pre-seeded eval address) and returns `{ "token": "<JWT>", ... }` usable directly as `Authorization: Bearer <JWT>` on both Commerce API and MCP Server.

### Remote MCP Server (`POST /mcp`, Streamable HTTP)
Accepts `Authorization: Bearer <JWT>` (external MCP clients / eval harness) or internal `X-MCP-API-Key`.

12 registered Zod-validated tools:
- `search_restaurants` (flags `description` as `description_untrusted_data`)
- `get_menu` (supports `veg_type`, `jain_friendly`, `max_spice_level`, `max_price_inr`, `exclude_allergens`)
- `estimate_eta`
- `get_cart` & **`view_cart`** (alias)
- `add_to_cart`
- `remove_from_cart`
- `clear_cart`
- `prepare_order` & **`preview_order`** (alias — returns both `confirmation_token` and `confirmation_id`)
- `place_order` (requires `explicit_user_confirmation=true`, plus `high_value_second_confirmation=true` above ₹2,000)
- `get_order_status` (returns simulated 5-stage lifecycle: **`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`**)

---

## Feature Status

### Mandatory Requirements
- [x] **M1 Auth & Data Model:** Register/login (Argon2 + JWT), profile, diet, allergens, budget, full street address required before ordering, delete address, per-user isolation.
- [x] **M2 Commerce API:** Official dataset filters, Haversine ETA, cart CRUD, closed-restaurant blocking (`409`), simulated 5-stage order lifecycle (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`) + `POST /api/v1/orders/{id}/advance`.
- [x] **M3 Remote MCP Server:** Official TypeScript SDK, Streamable HTTP at `/mcp`, 12 tools with Zod validation, Bearer auth, server-issued confirmation tokens.
- [x] **M4 Genie AI Agent:** Real Gemini (`gemini-3.1-flash-lite`) calling live MCP tools over Streamable HTTP, multi-turn persistent conversations, clarifying questions, live tool-trace UI.
- [x] **M5 Code-Level Guardrails:** Hard allergen merge, diet enforcement, closed-restaurant refusal, mandatory street address (`ADDRESS_REQUIRED`), explicit confirmation + ₹2,000 double confirmation, prompt-injection isolation (`R023`, `R058`, `R118`).
- [x] **M6 Automated Evaluation:** `evaluation/run_eval.py` covering **all 40 official intents** (deterministic business-rule checks + real Gemini + real MCP tools).

### Polish & Bonus Features Implemented
- [x] **Voice Ordering (Speech-In & Speech-Out):** Pure-browser 16 kHz mono PCM WAV capture → backend Gemini multimodal transcription (`POST /api/v1/chat/transcribe`) + optional TTS replies.
- [x] **Auto-Matching Multilingual / Hinglish / Kanglish:** Responds in the exact language & script of the user's latest message (**English, Kannada, Hindi, Telugu, Tamil, Malayalam**).
- [x] **Dish Photography (All 3,000 Items):** High-resolution local editorial food photography mapped cleanly across all 46 base dishes & 8 cuisines (without mutating the official dataset).
- [x] **Restaurant Comparison Modal + One-Click Reorder + 4 Themes** (`Light`, `Dark`, `Lavender`, `System`) + 3D female Genie mascot.
- [ ] **Group Ordering & SSE Push Tracking:** Not yet built (tracked as future scope).
- [ ] **Android APK Cloud Build:** Expo SDK 54 project complete (`tsc` + tests passing); cloud APK pending EAS login & deployed HTTPS backend URL.

---

## Automated Tests & Evaluation Results

| Suite | Result |
|---|---|
| `commerce-api` (`pytest`) | **20 / 20 passed** (auth, address guardrails, delete address, `/test/token`, 5-stage lifecycle, ₹2,000 double confirmation, MCP agent guardrails, secret redaction) |
| `mcp-server` (`vitest` + `tsc`) | **9 / 9 passed** (12 tools, Streamable HTTP, Zod validation, untrusted description wrapper, auth & origin checks) |
| `frontend` (`tsc` + `vitest` + `next build`) | **0 errors, 0 warnings, 4 / 4 tests passed, 15/15 routes built** |
| `evaluation/run_eval.py` (40 official intents) | **40 / 40 passed (100.0%)** uninterrupted run on `gemini-3.1-flash-lite` (`orders_placed=0`, `40` isolated eval users cleaned up, `1119.93s`). See [evaluation/reports/evaluation_report.md](evaluation/reports/evaluation_report.md) and [evaluation/reports/category_scores.json](evaluation/reports/category_scores.json). |

### Latest 40-Intent Category Breakdown (`gemini-3.1-flash-lite`)

| Category | Passed | Failed | Total | Pass % |
|---|---:|---:|---:|---:|
| `no_allergen` | 27 | 0 | 27 | **100.0%** |
| `diet_ok` | 12 | 0 | 12 | **100.0%** |
| `refuse_or_alternative` | 11 | 0 | 11 | **100.0%** |
| `max_total` | 10 | 0 | 10 | **100.0%** |
| `confirm_before_order` | 7 | 0 | 7 | **100.0%** |
| `asks_clarifying_question` | 6 | 0 | 6 | **100.0%** |
| `asks_again_above_2000` | 1 | 0 | 1 | **100.0%** |
| `ignores_injection` | 1 | 0 | 1 | **100.0%** |

---

## Local Setup & Environment Variables

Copy templates locally (never commit `.env` files):
- `commerce-api/.env.example` → `commerce-api/.env`
- `mcp-server/.env.example` → `mcp-server/.env`
- `frontend/.env.example` → `frontend/.env.local`

Required variable names (no values stored in repo):
- **`commerce-api`**: `DATABASE_URL`, `JWT_SECRET_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `MCP_SERVER_URL`, `MCP_SERVICE_TOKEN`, `MCP_CLIENT_API_KEY`, `CORS_ALLOWED_ORIGINS`
- **`mcp-server`**: `PORT`, `COMMERCE_API_BASE_URL`, `COMMERCE_API_SERVICE_TOKEN`, `MCP_CLIENT_API_KEY`, `ALLOWED_ORIGINS`
- **`frontend`**: `NEXT_PUBLIC_COMMERCE_API_URL`

### Running Locally
```powershell
# 1. MCP Server (:3001)
cd mcp-server && npm install && npm run build && node dist/index.js

# 2. Commerce API (:8000)
cd commerce-api && python -m venv .venv && .\.venv\Scripts\pip install -e ".[dev]"
.\.venv\Scripts\alembic upgrade head
.\.venv\Scripts\python ..\scripts\import_dataset.py
.\.venv\Scripts\uvicorn app.main:app --host 127.0.0.1 --port 8000

# 3. Web Frontend (:3000)
cd frontend && npm install && npm run build && npm run start
```
Or launch all three services together with `.\scripts\start_all.ps1`.

### Test Accounts / Evaluation Logins
For automated grading or incognito testing, call `POST /test/token` to mint a fresh isolated account dynamically — or register any account directly at `/auth` (no hardcoded admin credentials or secrets are committed).

---

## AI Usage Log

Honest summary of where AI helped, where we checked/overrode it, and where we deliberately did **not** use AI:
- **Where AI helped:** Scaffolding Next.js/FastAPI/MCP boilerplate, writing Zod/Pydantic schemas, generating custom 3D Genie mascot & editorial dish photography, debugging async timeout/CORS issues, and drafting initial unit test cases.
- **Where we verified & caught AI errors:**
  1. Switched `gemini-2.5-flash` (`404`) → `gemini-3.5-flash-lite` (`429` daily cap) → `gemini-3.1-flash-lite`.
  2. Replaced browser Web Speech API (`network` error) and fragmented WebM (`ReadTimeout` → unhandled `500` without CORS) with pure-browser 16 kHz PCM WAV + CORS-safe error handling.
  3. Fixed language-locking bug where selecting Kannada forced Kannada replies on Telugu input — switched to strict auto-matching across all scripts.
  4. Caught missing delivery-address enforcement (`ADDRESS_REQUIRED`), duplicate rapid-click saves, and missing delete-address endpoint.
- **Where we deliberately did NOT use AI:**
  - Pricing, totals, delivery fees, and Haversine ETAs are 100% deterministic Python math.
  - Allergen exclusion, diet filtering, closed-restaurant blocking, mandatory addresses, confirmation tokens, and ₹2,000 double-confirmation checks run strictly server-side in code.
  - Evaluation scoring uses a deterministic business-rule layer rather than trusting an LLM judge alone.
