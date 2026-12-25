# Twiggy Genie — Remote MCP Server

Standalone TypeScript **Model Context Protocol (MCP)** server using `@modelcontextprotocol/sdk` and **Streamable HTTP** transport (`/mcp`). Every tool invokes the real FastAPI Commerce API — no direct database access, no mocked responses, and no OpenAI dependency.

---

## Architecture & Security Model

- **Stateless per-request isolation:** Each `POST /mcp` request creates a scoped `McpServer` + `StreamableHTTPServerTransport` bound only to that caller's delegated `Authorization: Bearer <user_jwt>` and `X-Request-ID` — preventing cross-user session bleed and enabling horizontal scaling.
- **Agent-to-MCP authentication:** Enforces `X-MCP-API-Key` (constant-time compare) when `MCP_AUTH_ENABLED=true`, plus strict `ALLOWED_ORIGINS` checks.
- **MCP-to-API authentication:** Injects server-side `X-Service-Token` (`COMMERCE_API_SERVICE_TOKEN`) and forwards the caller's delegated `Authorization` header. Never trusts raw `user_id` arguments.
- **Untrusted catalog data isolation:** Restaurant `description` text from `search_restaurants` and `get_menu` is wrapped inside `description_untrusted_data` with `untrusted_data: true` and an explicit notice.
- **Defense-in-depth commerce safety:** Zod validates all tool inputs; Commerce API enforces open-restaurant blocks, dietary & allergen rules, authoritative pricing, single-use confirmation tokens, and the **₹2,000** second-confirmation threshold.

---

## Registered Tools (10)

| Tool | Commerce API Endpoint | Auth Required |
| --- | --- | --- |
| `search_restaurants` | `GET /api/v1/restaurants` | Optional JWT |
| `get_menu` | `GET /api/v1/restaurants/{id}/menu` | Optional JWT |
| `estimate_eta` | `GET /api/v1/restaurants/{id}/eta` | Optional JWT |
| `get_cart` | `GET /api/v1/cart` | User JWT required |
| `add_to_cart` | `POST /api/v1/cart/items` | User JWT required |
| `remove_from_cart` | `DELETE /api/v1/cart/items/{item_id}` | User JWT required |
| `clear_cart` | `DELETE /api/v1/cart` | User JWT required |
| `prepare_order` | `POST /api/v1/orders/prepare` | User JWT required |
| `place_order` | `POST /api/v1/orders/confirm` | User JWT required + confirmation token (+ 2nd confirm > ₹2,000) |
| `get_order_status` | `GET /api/v1/orders/{order_id}` | User JWT required |

---

## Environment Variables (`mcp-server/.env`)

Copy `mcp-server/.env.example` → `mcp-server/.env` (never commit `.env`):

| Variable | Default | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development` \| `test` \| `production` |
| `PORT` / `HOST` | `3001` / `0.0.0.0` | Listen port and host |
| `MCP_PATH` | `/mcp` | Streamable HTTP endpoint path |
| `ALLOWED_ORIGINS` | `http://localhost:3000,http://localhost:8000` | Allowed browser origins (CORS/CSRF) |
| `COMMERCE_API_BASE_URL` | `http://localhost:8000` | FastAPI Commerce API base URL |
| `COMMERCE_API_TIMEOUT_MS` | `10000` | Upstream HTTP timeout (ms) |
| `COMMERCE_API_SERVICE_TOKEN` | *(secret)* | Must match `MCP_SERVICE_TOKEN` in `commerce-api/.env` |
| `MCP_AUTH_ENABLED` | `true` | Enforce `X-MCP-API-Key` on `/mcp` |
| `MCP_CLIENT_API_KEY` | *(secret)* | Must match `MCP_CLIENT_API_KEY` in `commerce-api/.env` |
| `HIGH_VALUE_ORDER_CONFIRM_THRESHOLD_INR` | `2000` | Double-confirmation threshold |
| `REQUIRE_CONFIRMATION_TOKEN` | `true` | Reject `place_order` when `explicit_user_confirmation=false` |

---

## Local Commands

```powershell
cd C:\Users\USER\Desktop\Twiggy-genie\mcp-server
npm install
npm run typecheck
npm run build
npm test        # Vitest automated suite
npm run dev     # Starts Streamable HTTP server on http://localhost:3001/mcp
```

Health probes:
- `GET http://localhost:3001/health/live`
- `GET http://localhost:3001/health/ready` (probes `COMMERCE_API_BASE_URL/health/live`)
