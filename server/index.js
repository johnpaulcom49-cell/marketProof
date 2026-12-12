import { createServer } from "./app.js";
import { env, integrationStatus } from "./config/env.js";
import { persistenceStatus } from "./services/supabase.service.js";
import { startMonitoringScheduler, stopMonitoringScheduler } from "./services/monitoring.service.js";
import { logger } from "./utils/logger.js";

const app = createServer();

const server = app.listen(env.port, () => {
  logger.info("MarketProof API listening", {
    url: `http://localhost:${env.port}/api`,
    mode: "live",
    coingecko: env.coingecko.enabled ? env.coingecko.tier : "not-configured",
    onchainFallback: env.coingecko.enabled ? "disabled" : "geckoterminal",
    persistence: persistenceStatus().mode,
  });
  for (const source of integrationStatus()) {
    logger.info("integration", {
      name: source.name,
      configured: source.configured,
      mode: source.mode,
    });
  }
  startMonitoringScheduler();
});

function shutdown(signal) {
  logger.info("shutting down", { signal });
  stopMonitoringScheduler();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 8000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
