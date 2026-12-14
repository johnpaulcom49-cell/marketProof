import { asyncHandler } from "../utils/httpError.js";
import { sendData } from "../utils/response.js";
import { env } from "../config/env.js";
import { cacheSize } from "../services/cache.js";
import {
  createApiKey,
  listApiKeys,
  revokeApiKey,
  persistenceStatus,
} from "../services/supabase.service.js";
import { integrationStatusWithPersistence } from "../services/integrationStatus.service.js";

export const overview = asyncHandler(async (req, res) => {
  const baseUrl = `${req.protocol}://${req.get("host")}/api`;
  const persistence = persistenceStatus();
  return sendData(res, req, {
    name: "MarketProof API",
    version: "v1",
    baseUrl,
    mode: "live",
    apiKeyRequired: env.requireApiKey,
    authentication: env.requireApiKey
      ? "Browser users authenticate with a Supabase session. External clients send Authorization: Bearer <scoped API key>."
      : "Public read endpoints are open and rate limited. Developer key management requires an admin key.",
    endpoints: [
      { method: "GET", path: "/v1/tokens/search?q=", description: "Search registry and onchain pools" },
      { method: "GET", path: "/v1/tokens/:mint", description: "Token snapshot with evidence checks" },
      { method: "GET", path: "/v1/tokens/:mint/pools", description: "Top onchain liquidity pools" },
      { method: "GET", path: "/v1/pools/:address", description: "Pool detail" },
      { method: "GET", path: "/v1/pools/:address/ohlcv/:timeframe", description: "Pool OHLCV history" },
      { method: "POST", path: "/v1/investigations", description: "Run an investigation" },
      { method: "GET", path: "/v1/reports/:id", description: "Latest report for a token" },
      { method: "GET", path: "/v1/watchlist", description: "Stored watchlist" },
      { method: "GET", path: "/v1/watchlist/quotes?ids=", description: "Watchlist quotes" },
      { method: "GET", path: "/v1/monitoring/alerts", description: "Finding alerts plus persisted monitoring change alerts" },
      { method: "GET", path: "/v1/monitoring/status", description: "Scheduler status, interval and last run" },
      { method: "GET", path: "/v1/monitoring/runs", description: "Recent monitoring run records" },
      { method: "POST", path: "/v1/monitoring/check", description: "Run watchlist investigations now and return detected changes" },
      { method: "PUT", path: "/v1/monitoring/preferences", description: "Update alert thresholds and polling interval" },
      { method: "GET", path: "/v1/agent/status", description: "Agent mode (LLM or deterministic evidence summary)" },
      { method: "POST", path: "/v1/reports/:id/agent/ask", description: "Ask about a report using only its verification evidence" },
      { method: "POST", path: "/v1/agent/ask", description: "Run an investigation for a token and ask about its findings" },
    ],
    rateLimits: env.rateLimit,
    authenticationRequired: env.requireApiKey,
    integrations: integrationStatusWithPersistence(persistence),
    persistence,
  });
});

export const keys = asyncHandler(async (req, res) => {
  const rows = await listApiKeys();
  return sendData(res, req, rows, { count: rows.length });
});

export const createKey = asyncHandler(async (req, res) => {
  const result = await createApiKey(req.body);
  return sendData(
    res,
    req,
    { key: result.key, record: result.record },
    {
      note: "The raw key is shown once and only its SHA-256 hash is stored. Keep it server-side.",
      requestedBy: req.apiKey?.id || null,
    },
  );
});

export const revokeKey = asyncHandler(async (req, res) => {
  const result = await revokeApiKey(req.params.id);
  return sendData(res, req, result);
});

export const usage = asyncHandler(async (req, res) => {
  const persistence = persistenceStatus();
  return sendData(res, req, {
    cacheEntries: cacheSize(),
    rateLimits: env.rateLimit,
    authenticationRequired: env.requireApiKey,
    integrations: integrationStatusWithPersistence(persistence),
    persistence,
  });
});
