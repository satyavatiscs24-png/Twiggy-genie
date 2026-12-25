# Twiggy Genie — Phased Implementation Roadmap

## Phase 1 — Foundation & Architecture *(Current Phase — Complete)*
- Inspect workspace & official dataset archive (`1797832421911-twiggy_genie_v1.zip`).
- Create monorepo skeleton (`frontend/`, `commerce-api/`, `mcp-server/`, `datasets/`, `evaluation/`, `docs/`, `scripts/`).
- Add project configuration files & `.env.example` templates.
- Write architecture doc, health-check specification, DB/dataset plan, and README skeleton.

## Phase 2 — Database, Dataset Import & Commerce API Core
- Implement SQLAlchemy 2.0 models and initial Alembic migration.
- Implement `scripts/extract_dataset.py` and `scripts/import_dataset.py` (idempotent upsert, strict validation).
- Implement `/health/live` and `/health/ready`.
- Implement authentication (JWT + Argon2, optional Supabase JWT compatibility).
- Implement REST endpoints: restaurants, menu filtering, ETA, cart, order prepare/confirm (with ₹2,000 double confirmation), order status.
- Add pytest unit & integration tests (closed restaurant block, allergen block, ID preservation, auth checks).

## Phase 3 — Remote TypeScript MCP Server
- Implement Express 5 + `@modelcontextprotocol/sdk` Streamable HTTP server (`/mcp`).
- Add origin allow-list, API key authentication, and correlation ID forwarding.
- Implement typed Commerce API HTTP client and Zod-validated MCP tools (`search_restaurants`, `get_menu`, `estimate_eta`, `get_cart`, `add_to_cart`, `remove_from_cart`, `clear_cart`, `prepare_order`, `place_order`, `get_order_status`).
- Add `/health/live` and `/health/ready`.
- Add Vitest tests + MCP Inspector verification.

## Phase 4 — Configurable AI Agent & Safety Guardrails
- Implement `LLMProvider` abstraction (`gemini` via `google-genai` and `openai` via `openai`).
- Connect agent host to `mcp-server` via real MCP client (`tools/list`, `tools/call`).
- Enforce untrusted data framing for restaurant `description` fields.
- Implement explicit confirmation state machine + ₹2,000 high-value second confirmation.
- Add streaming chat endpoint on `commerce-api`.

## Phase 5 — Premium Next.js Frontend
- Initialize Tailwind CSS v4 theme + shadcn/ui components.
- Build responsive layout: discovery home, restaurant & menu explorer, dietary/allergen profile drawer, live cart, order tracking.
- Build conversational AI concierge panel with live tool-activity indicators, structured dish cards, and explicit confirmation / high-value confirmation cards.
- Add `/api/health` Route Handler.

## Phase 6 — Automated Evaluation, Hardening & Demo Readiness
- Build `evaluation/` harness running >= 25 (target: all 40) cases from `intents.json` end-to-end.
- Verify prompt-injection resistance, allergen compliance, dietary compliance, clarifying questions, closed-restaurant refusals, budget caps, and ₹2,000 double confirmation.
- Document eval report, deployment configs (Docker / cloud), and final demo checklist.
