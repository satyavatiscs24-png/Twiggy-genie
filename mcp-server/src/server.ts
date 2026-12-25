import express, { type Request, type Response } from "express";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { AppConfig } from "./config.js";
import {
  createMcpAuthMiddleware,
  createOriginMiddleware,
  createRequestContextMiddleware,
} from "./auth/middleware.js";
import { CommerceApiClient, type FetchLike } from "./client/commerceApiClient.js";
import { createTwiggyMcpServer, TOOL_NAMES } from "./tools/registerTools.js";

const SERVER_VERSION = "0.1.0";

export interface CreateAppOptions {
  fetchFn?: FetchLike;
}

export function createMcpExpressApp(config: AppConfig, options: CreateAppOptions = {}) {
  const startedAt = performance.now();
  const commerceClient = new CommerceApiClient(config, options.fetchFn ?? fetch);
  const app = express();

  app.disable("x-powered-by");
  app.use(express.json({ limit: "1mb" }));
  app.use(createRequestContextMiddleware());
  app.use(createOriginMiddleware(config));

  const healthPayload = (
    status: "ok" | "degraded" | "error",
    checks: Record<string, unknown>
  ) => ({
    service: "mcp-server",
    status,
    version: SERVER_VERSION,
    environment: config.nodeEnv,
    timestamp: new Date().toISOString(),
    uptime_seconds: Math.round(((performance.now() - startedAt) / 1000) * 100) / 100,
    checks,
  });

  // Liveness probe — no downstream calls
  app.get("/health/live", (_req: Request, res: Response) => {
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.status(200).json(healthPayload("ok", {}));
  });

  // Readiness probe — verifies Commerce API liveness
  const handleReady = async (_req: Request, res: Response) => {
    res.setHeader("Cache-Control", "no-store, max-age=0");
    const apiProbe = await commerceClient.checkHealthLive(2000);
    const overall: "ok" | "degraded" | "error" = apiProbe.ok ? "ok" : "error";
    res.status(overall === "ok" ? 200 : 503).json(
      healthPayload(overall, {
        commerce_api: {
          status: apiProbe.ok ? "ok" : "error",
          latency_ms: apiProbe.latencyMs,
        },
        auth_config: {
          status:
            config.mcpAuthEnabled && !config.clientApiKeyConfigured ? "degraded" : "ok",
          details: {
            mcp_auth_enabled: config.mcpAuthEnabled,
            client_api_key_configured: config.clientApiKeyConfigured,
            service_token_configured: config.serviceTokenConfigured,
          },
        },
        tools_registered: {
          status: "ok",
          details: {
            count: TOOL_NAMES.length,
            tools: [...TOOL_NAMES],
          },
        },
      })
    );
  };

  app.get("/health/ready", handleReady);
  app.get("/health", handleReady);

  // Streamable HTTP MCP endpoint — stateless per-request isolation prevents cross-user JWT leaks.
  const mcpAuth = createMcpAuthMiddleware(config);

  app.post(config.mcpPath, mcpAuth, async (req: Request, res: Response) => {
    const ctx = req.mcpContext ?? { requestId: "mcp_unknown" };
    const server = createTwiggyMcpServer(commerceClient, config, ctx);
    const transport = new StreamableHTTPServerTransport({
      enableJsonResponse: true,
    });

    res.on("close", () => {
      void transport.close();
      void server.close();
    });

    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch {
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: "2.0",
          error: {
            code: -32603,
            message: "Internal MCP transport error.",
          },
          id: null,
        });
      }
    }
  });

  app.get(config.mcpPath, mcpAuth, (_req: Request, res: Response) => {
    res.status(405).json({
      jsonrpc: "2.0",
      error: {
        code: -32000,
        message: "Method not allowed. Use POST on stateless Streamable HTTP endpoint.",
      },
      id: null,
    });
  });

  app.delete(config.mcpPath, mcpAuth, (_req: Request, res: Response) => {
    res.status(405).json({
      jsonrpc: "2.0",
      error: {
        code: -32000,
        message: "Method not allowed. Stateless MCP server manages no persistent sessions.",
      },
      id: null,
    });
  });

  return { app, commerceClient };
}
