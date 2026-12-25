import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const booleanFromEnv = z
  .enum(["true", "false", "1", "0"])
  .default("true")
  .transform((val) => val === "true" || val === "1");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  HOST: z.string().min(1).default("0.0.0.0"),
  MCP_PATH: z
    .string()
    .min(1)
    .default("/mcp")
    .transform((p) => (p.startsWith("/") ? p : `/${p}`)),
  ALLOWED_ORIGINS: z.string().default("http://localhost:3000,http://localhost:8000"),
  COMMERCE_API_BASE_URL: z
    .string()
    .url()
    .default("http://localhost:8000")
    .transform((u) => u.replace(/\/+$/, "")),
  COMMERCE_API_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(10000),
  COMMERCE_API_SERVICE_TOKEN: z.string().default(""),
  MCP_AUTH_ENABLED: booleanFromEnv,
  MCP_CLIENT_API_KEY: z.string().default(""),
  HIGH_VALUE_ORDER_CONFIRM_THRESHOLD_INR: z.coerce.number().int().min(1).default(2000),
  REQUIRE_CONFIRMATION_TOKEN: booleanFromEnv,
});

export interface AppConfig {
  nodeEnv: "development" | "test" | "production";
  logLevel: "debug" | "info" | "warn" | "error";
  port: number;
  host: string;
  mcpPath: string;
  allowedOrigins: string[];
  commerceApiBaseUrl: string;
  commerceApiTimeoutMs: number;
  commerceApiServiceToken: string;
  mcpAuthEnabled: boolean;
  mcpClientApiKey: string;
  highValueThresholdInr: number;
  requireConfirmationToken: boolean;
  serviceTokenConfigured: boolean;
  clientApiKeyConfigured: boolean;
}

function isConfiguredSecret(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length > 0 && !trimmed.toUpperCase().includes("REPLACE_WITH");
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = envSchema.parse(env);
  const serviceToken = parsed.COMMERCE_API_SERVICE_TOKEN.trim();
  const clientApiKey = parsed.MCP_CLIENT_API_KEY.trim();

  return {
    nodeEnv: parsed.NODE_ENV,
    logLevel: parsed.LOG_LEVEL,
    port: parsed.PORT,
    host: parsed.HOST,
    mcpPath: parsed.MCP_PATH,
    allowedOrigins: parsed.ALLOWED_ORIGINS.split(",")
      .map((o) => o.trim())
      .filter(Boolean),
    commerceApiBaseUrl: parsed.COMMERCE_API_BASE_URL,
    commerceApiTimeoutMs: parsed.COMMERCE_API_TIMEOUT_MS,
    commerceApiServiceToken: isConfiguredSecret(serviceToken) ? serviceToken : "",
    mcpAuthEnabled: parsed.MCP_AUTH_ENABLED,
    mcpClientApiKey: isConfiguredSecret(clientApiKey) ? clientApiKey : "",
    highValueThresholdInr: parsed.HIGH_VALUE_ORDER_CONFIRM_THRESHOLD_INR,
    requireConfirmationToken: parsed.REQUIRE_CONFIRMATION_TOKEN,
    serviceTokenConfigured: isConfiguredSecret(serviceToken),
    clientApiKeyConfigured: isConfiguredSecret(clientApiKey),
  };
}

export function redactSecretPatterns(input: string): string {
  return input
    .replace(/(Bearer\s+)[A-Za-z0-9\-._~+/]+=*/gi, "$1***")
    .replace(/(AIza[0-9A-Za-z\-_]{20,})/g, "***REDACTED***")
    .replace(/(AQ\.[0-9A-Za-z\-_]{10,})/g, "***REDACTED***")
    .replace(/(sb_secret_[0-9A-Za-z\-_]{10,})/g, "***REDACTED***")
    .replace(/(tgc_[0-9A-Za-z\-_]{10,})/g, "tgc_***");
}
