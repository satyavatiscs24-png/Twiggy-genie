import { loadConfig } from "./config.js";
import { createMcpExpressApp } from "./server.js";

const config = loadConfig();
const { app } = createMcpExpressApp(config);

const httpServer = app.listen(config.port, config.host, () => {
  console.log(
    JSON.stringify({
      event: "mcp_server_started",
      host: config.host,
      port: config.port,
      mcp_path: config.mcpPath,
      commerce_api_base_url: config.commerceApiBaseUrl,
      auth_enabled: config.mcpAuthEnabled,
      service_token_configured: config.serviceTokenConfigured,
      client_api_key_configured: config.clientApiKeyConfigured,
    })
  );
});

const shutdown = (signal: string) => {
  console.log(JSON.stringify({ event: "mcp_server_stopping", signal }));
  httpServer.close(() => {
    process.exit(0);
  });
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
