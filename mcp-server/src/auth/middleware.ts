import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import type { AppConfig } from "../config.js";

export interface RequestContext {
  requestId: string;
  userAuthorization?: string;
}

declare global {
  namespace Express {
    interface Request {
      mcpContext?: RequestContext;
    }
  }
}

export function timingSafeEqualStrings(provided: string, expected: string): boolean {
  if (!provided || !expected) {
    return false;
  }
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

export function extractBearerToken(headerValue: string | undefined): string | undefined {
  if (!headerValue) return undefined;
  const trimmed = headerValue.trim();
  if (!trimmed.toLowerCase().startsWith("bearer ")) return undefined;
  const token = trimmed.slice(7).trim();
  return token.length > 0 ? `Bearer ${token}` : undefined;
}

export function createRequestContextMiddleware() {
  return (req: Request, res: Response, next: NextFunction): void => {
    const incomingId = req.header("x-request-id")?.trim();
    const requestId =
      incomingId && incomingId.length <= 64
        ? incomingId
        : `mcp_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;

    const userAuthorization = extractBearerToken(req.header("authorization"));
    req.mcpContext = {
      requestId,
      ...(userAuthorization !== undefined ? { userAuthorization } : {}),
    };
    res.setHeader("X-Request-ID", requestId);
    next();
  };
}

export function createOriginMiddleware(config: AppConfig) {
  const allowed = new Set(config.allowedOrigins);
  return (req: Request, res: Response, next: NextFunction): void => {
    const origin = req.header("origin");
    if (!origin) {
      // Non-browser server-to-server callers (FastAPI agent host, CLI tests) omit Origin.
      next();
      return;
    }
    if (!allowed.has(origin)) {
      res.status(403).json({
        error: {
          code: "FORBIDDEN_ORIGIN",
          message: "Origin is not allowed by MCP server policy.",
          request_id: req.mcpContext?.requestId ?? "",
        },
      });
      return;
    }
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization, X-MCP-API-Key, X-Request-ID, Mcp-Session-Id, MCP-Protocol-Version"
    );
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    res.setHeader("Access-Control-Expose-Headers", "Mcp-Session-Id, X-Request-ID");
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  };
}

export function createMcpAuthMiddleware(config: AppConfig) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!config.mcpAuthEnabled) {
      next();
      return;
    }
    if (!config.clientApiKeyConfigured) {
      res.status(503).json({
        error: {
          code: "AUTH_NOT_CONFIGURED",
          message: "MCP_CLIENT_API_KEY is not configured while MCP_AUTH_ENABLED=true.",
          request_id: req.mcpContext?.requestId ?? "",
        },
      });
      return;
    }

    // Accept EITHER internal X-MCP-API-Key OR standard Bearer JWT (for external MCP clients
    // like Claude Desktop, Cursor, MCP Inspector, and automated evaluation harnesses).
    // Note: FastAPI Commerce API authoritatively verifies every Bearer JWT per user.
    const providedKey = req.header("x-mcp-api-key")?.trim() ?? "";
    const hasValidApiKey = timingSafeEqualStrings(providedKey, config.mcpClientApiKey);
    const hasBearerToken = Boolean(req.mcpContext?.userAuthorization);

    if (!hasValidApiKey && !hasBearerToken) {
      res.status(401).json({
        error: {
          code: "UNAUTHORIZED",
          message: "Missing valid X-MCP-API-Key or Authorization: Bearer <token> header.",
          request_id: req.mcpContext?.requestId ?? "",
        },
      });
      return;
    }
    next();
  };
}
