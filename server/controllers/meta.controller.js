import { env, integrationStatus } from "../config/env.js";
import { publicTokenCatalog } from "../config/tokens.js";
import { persistenceStatus } from "../services/supabase.service.js";
import { cacheSize } from "../services/cache.js";
import { sendData } from "../utils/response.js";

export function health(req, res) {
  sendData(
    res,
    req,
    {
      status: "ok",
      service: "marketproof-api",
      version: "0.2.0",
      mode: "live",
      uptimeSeconds: Math.round(process.uptime()),
      integrations: integrationStatus(),
      persistence: persistenceStatus(),
    },
    { cacheEntries: cacheSize() },
  );
}

export function meta(req, res) {
  sendData(
    res,
    req,
    {
      dataset: {
        registry: publicTokenCatalog(),
        indexedTokens: publicTokenCatalog().length,
        source: "canonical-solana-registry",
      },
      integrations: integrationStatus(),
      persistence: persistenceStatus(),
      limits: env.rateLimit,
      apiKeyRequired: env.requireApiKey,
      accountsConnected: false,
    },
    { cacheEntries: cacheSize() },
  );
}

export function catalog(req, res) {
  sendData(res, req, publicTokenCatalog(), {
    note: "Identity metadata only. Prices are fetched from CoinGecko onchain data per request.",
  });
}
