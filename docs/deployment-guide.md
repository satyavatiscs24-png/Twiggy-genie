# Twiggy Genie — Production Deployment Guide

Deploy services in the **exact order below** so each service receives verified HTTPS URLs from its dependencies. **Never commit `.env` files or paste secrets into source files.**

---

## 1. Database — Supabase PostgreSQL *(Already Provisioned & Seeded)*
- Migrations `0001_initial_schema` and `0002_chat_conversations` are already applied.
- Official catalog (`120` restaurants, `3,000` dishes) is already seeded verbatim.
- Ensure your production `DATABASE_URL` uses `postgresql+psycopg://...` and `?sslmode=require`.
- **Never run destructive resets in production.**

---

## 2. Backend — FastAPI Commerce API (`commerce-api/`)
Deploy via [render.yaml](../render.yaml) or any Docker host (Render / Railway / Fly.io / Cloud Run) using [commerce-api/Dockerfile](../commerce-api/Dockerfile).

Required environment variables (set in host dashboard):
- `APP_ENV=production`, `DEBUG=false`, `LOG_LEVEL=INFO`
- `DATABASE_URL` *(Supabase Session Pooler URL with `%40`-encoded password & `?sslmode=require`)*
- `GEMINI_API_KEY` *(rotated production key)*
- `AI_PROVIDER=gemini`, `GEMINI_MODEL=gemini-3.5-flash-lite`
- `JWT_SECRET_KEY` *(strong 64-char random)*
- `MCP_SERVICE_TOKEN` *(must match MCP `COMMERCE_API_SERVICE_TOKEN`)*
- `MCP_CLIENT_API_KEY` *(must match MCP `MCP_CLIENT_API_KEY`)*
- `MCP_SERVER_URL` *(set after Step 3: `https://<mcp-host>/mcp`)*
- `CORS_ALLOWED_ORIGINS` *(set after Step 4: `https://<vercel-host>`)*
- Optional: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_JWT_SECRET`

Verify:
```bash
curl -i https://<commerce-api-host>/health/ready
```

---

## 3. Remote MCP Server (`mcp-server/`)
Deploy using [mcp-server/Dockerfile](../mcp-server/Dockerfile) (Streamable HTTP at `/mcp`).

Required environment variables:
- `NODE_ENV=production`, `HOST=0.0.0.0`, `MCP_PATH=/mcp`
- `COMMERCE_API_BASE_URL=https://<commerce-api-host>`
- `COMMERCE_API_SERVICE_TOKEN` *(identical to FastAPI `MCP_SERVICE_TOKEN`)*
- `MCP_AUTH_ENABLED=true`
- `MCP_CLIENT_API_KEY` *(identical to FastAPI `MCP_CLIENT_API_KEY`)*
- `ALLOWED_ORIGINS=https://<vercel-host>,https://<commerce-api-host>`

Then update `MCP_SERVER_URL=https://<mcp-host>/mcp` on the FastAPI service and redeploy FastAPI.

Verify:
```bash
curl -i https://<mcp-host>/health/ready
curl -i -X POST https://<mcp-host>/mcp -H "Content-Type: application/json" -d '{}'  # Expect 401
```

---

## 4. Web Frontend (`frontend/` → Vercel)
1. Import repository in Vercel and set **Root Directory** to `frontend`.
2. [frontend/vercel.json](../frontend/vercel.json) configures Next.js build & security headers automatically.
3. Set environment variables (NO secrets!):
   - `NEXT_PUBLIC_APP_NAME=Twiggy Genie`
   - `NEXT_PUBLIC_APP_URL=https://<vercel-host>`
   - `NEXT_PUBLIC_COMMERCE_API_URL=https://<commerce-api-host>`
   - `COMMERCE_API_INTERNAL_URL=https://<commerce-api-host>`
   - Optional: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
4. Deploy, then add `https://<vercel-host>` to FastAPI `CORS_ALLOWED_ORIGINS` and MCP `ALLOWED_ORIGINS`.

Verify:
```bash
curl -i "https://<vercel-host>/api/health?deep=true"
```

---

## 5. Android APK (`mobile/` → EAS Build, No Expo Go)
1. Replace `https://REPLACE_WITH_DEPLOYED_COMMERCE_API_URL` in [mobile/eas.json](../mobile/eas.json) (`preview` & `production`) and [mobile/app.json](../mobile/app.json) (`extra.commerceApiUrl`) with your deployed HTTPS FastAPI URL.
2. Run:
   ```powershell
   cd C:\Users\USER\Desktop\Twiggy-genie\mobile
   npx eas-cli login
   npx eas-cli build:configure
   npm run build:apk:preview
   ```
3. Download the generated `.apk` from the Expo EAS dashboard and install on any Android device.
