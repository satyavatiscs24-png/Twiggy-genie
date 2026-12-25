# Twiggy Genie — Health-Check Endpoint Specification

## 1. Purpose

Every deployable service (`commerce-api`, `mcp-server`, `frontend`) exposes standardized, **unauthenticated**, lightweight health endpoints for:

- Container orchestrators / load balancers (liveness & readiness probes)
- Automated smoke tests and CI checks
- Hackathon evaluators verifying all services are online and wired together

> **Security Rule:** Health endpoints must **never** return secrets, API keys, full database URLs, internal stack traces, or user data.

---

## 2. Endpoint Matrix

| Service | Liveness (Process Up) | Readiness (Dependencies Healthy) | Deep/Diagnostic (Optional, Non-Sensitive) |
| --- | --- | --- | --- |
| **`commerce-api` (`:8000`)** | `GET /health/live` | `GET /health/ready` | `GET /health` (alias of readiness summary) |
| **`mcp-server` (`:3001`)** | `GET /health/live` | `GET /health/ready` | `GET /health` (alias of readiness summary) |
| **`frontend` (`:3000`)** | `GET /api/health` | `GET /api/health?deep=true` | — |

---

## 3. Response Schema

All services share a uniform JSON structure:

```json
{
  "service": "commerce-api",
  "status": "ok",
  "version": "0.1.0",
  "environment": "development",
  "timestamp": "2026-12-24T10:15:00Z",
  "uptime_seconds": 124.5,
  "checks": {
    "database": {
      "status": "ok",
      "latency_ms": 4.2
    },
    "dataset": {
      "status": "ok",
      "details": {
        "restaurants_loaded": 120,
        "dishes_loaded": 3000
      }
    }
  }
}
```

### Field Definitions

| Field | Type | Description |
| --- | --- | --- |
| `service` | `string` | Identifier: `"commerce-api"`, `"mcp-server"`, or `"frontend"`. |
| `status` | `"ok" \| "degraded" \| "error"` | Aggregate status across required checks. |
| `version` | `string` | Semantic version from `pyproject.toml` or `package.json`. |
| `environment` | `string` | `development`, `staging`, or `production`. |
| `timestamp` | `string` (ISO-8601 UTC) | Server UTC time when the probe executed. |
| `uptime_seconds` | `number` | Seconds elapsed since process startup. |
| `checks` | `object` | Map of named dependency checks; omitted or empty on `/health/live`. |

### HTTP Status Codes

| Overall `status` | HTTP Status | Meaning |
| --- | --- | --- |
| `"ok"` | `200 OK` | Service and all required dependencies are healthy. |
| `"degraded"` | `200 OK` | Service can handle core traffic, but a non-critical dependency (e.g., optional LLM config in local dev) needs attention. |
| `"error"` | `503 Service Unavailable` | A required dependency (e.g., PostgreSQL for `commerce-api`, or `commerce-api` reachability for `mcp-server`) failed. |

---

## 4. Per-Service Probe Details

### 4.1 `commerce-api`

- **`GET /health/live`**
  - Does **not** touch PostgreSQL or external APIs.
  - Always returns `200 OK` while the ASGI event loop is responsive.
- **`GET /health/ready`**
  - **`database` (required):** Executes `SELECT 1` with a 2-second timeout. Failure → `status: "error"`, HTTP `503`.
  - **`dataset` (informational/degraded):** Checks `restaurants` and `dishes` row counts (cached for 60s to avoid hot polling overhead). `0` rows → `status: "degraded"` with message `"Dataset not seeded yet"`.
  - **`mcp_server` (optional/degraded):** Probes `${MCP_SERVER_URL}/health/live` (2s timeout). Failure → `status: "degraded"` (core REST API stays usable).
  - **`ai_provider` (config-only, never calls paid LLM):** Reports configured provider (`"gemini"` / `"openai"`) and boolean `api_key_configured: true | false`. **Never** returns the key value or prefix.

### 4.2 `mcp-server`

- **`GET /health/live`**
  - Verifies Express + MCP runtime initialized cleanly. No downstream HTTP calls.
  - Returns `200 OK`.
- **`GET /health/ready`**
  - **`commerce_api` (required):** Probes `${COMMERCE_API_BASE_URL}/health/live` with a 2-second timeout. Failure → `status: "error"`, HTTP `503`.
  - **`auth_config` (informational):** Reports `mcp_auth_enabled: true | false` and `service_token_configured: true | false`.
  - **`tools_registered` (informational):** Count of registered MCP tools (e.g., `10` once implemented).

### 4.3 `frontend`

- **`GET /api/health`**
  - Lightweight Next.js Route Handler confirming server rendering runtime is up.
  - When `?deep=true`, optionally pings `COMMERCE_API_INTERNAL_URL/health/live` and reports `status: "ok" | "degraded"`.

---

## 5. Cache & Rate Headers

All health responses must set:

```http
Cache-Control: no-store, max-age=0
Content-Type: application/json
```

Target latency budgets:
- `/health/live`: `< 20 ms` p95
- `/health/ready`: `< 250 ms` p95 (with 2s hard timeout per downstream check)

---

## 6. Planned Verification Commands (Phase 2+)

```powershell
curl.exe -i http://localhost:8000/health/live
curl.exe -i http://localhost:8000/health/ready
curl.exe -i http://localhost:3001/health/live
curl.exe -i http://localhost:3001/health/ready
curl.exe -i http://localhost:3000/api/health
```
