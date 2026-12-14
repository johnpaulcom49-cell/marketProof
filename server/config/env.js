import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

// server/.env wins, project-root .env is a fallback for local development.
dotenv.config({
  path: [
    fileURLToPath(new URL("../.env", import.meta.url)),
    fileURLToPath(new URL("../../.env", import.meta.url)),
  ],
});

const number = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const list = (value, fallback = []) =>
  (value ? value.split(",") : fallback).map((item) => item.trim()).filter(Boolean);

export function resolveApiKeyRequirement(nodeEnv, setting) {
  if (setting === "1") return true;
  if (setting === "0") return false;
  return nodeEnv === "production";
}

const apiKey = process.env.COINGECKO_API_KEY || "";
// CoinGecko determines the correct host/header from the plan, not from a
// documented key-prefix convention. Default to the free Demo plan and require
// COINGECKO_API_TIER=pro for paid keys so the key is never sent to the wrong host.
const requestedTier = (process.env.COINGECKO_API_TIER || "demo").trim().toLowerCase();
const coingeckoTier = requestedTier === "pro" || requestedTier === "paid" ? "pro" : "demo";

const coingeckoBase =
  process.env.COINGECKO_API_BASE_URL ||
  (coingeckoTier === "pro"
    ? "https://pro-api.coingecko.com/api/v3"
    : "https://api.coingecko.com/api/v3");

const llmApiKey = process.env.LLM_API_KEY || process.env.OPENAI_API_KEY || "";
const llmModel = process.env.LLM_MODEL || "gpt-4o-mini";

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: number(process.env.PORT, 4000),
  trustProxy: process.env.TRUST_PROXY === "1",
  corsOrigins: list(process.env.CORS_ORIGIN, [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
  ]),
  requestTimeoutMs: number(process.env.REQUEST_TIMEOUT_MS, 12000),
  providerRetries: number(process.env.PROVIDER_RETRIES, 2),
  coingecko: {
    apiKey,
    tier: coingeckoTier,
    baseUrl: coingeckoBase.replace(/\/$/, ""),
    keyHeader: coingeckoTier === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key",
    enabled: Boolean(apiKey),
  },
  geckoterminal: {
    baseUrl: (process.env.GECKOTERMINAL_API_URL || "https://api.geckoterminal.com/api/v2").replace(
      /\/$/,
      "",
    ),
  },
  solana: {
    rpcUrl: process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com",
    commitment: process.env.SOLANA_COMMITMENT || "confirmed",
  },
  supabase: {
    url: process.env.SUPABASE_URL || "",
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
    enabled: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
  },
  developerApiKey: process.env.MARKETPROOF_API_KEY || "",
  adminApiKey: process.env.MARKETPROOF_ADMIN_KEY || "",
  requireApiKey: resolveApiKeyRequirement(
    process.env.NODE_ENV || "development",
    process.env.REQUIRE_API_KEY,
  ),
  workspaceKey: process.env.MARKETPROOF_WORKSPACE || "default",
  llm: {
    // OpenAI-compatible Chat Completions API. The key never leaves the server;
    // without it the agent uses a deterministic evidence-summary fallback.
    enabled: Boolean(llmApiKey && llmModel),
    apiKey: llmApiKey,
    model: llmModel,
    baseUrl: (process.env.LLM_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, ""),
    timeoutMs: number(process.env.LLM_TIMEOUT_MS, 20000),
    maxTokens: number(process.env.LLM_MAX_TOKENS, 900),
  },
  monitoring: {
    enabled: process.env.MONITORING_ENABLED !== "0",
    intervalMinutes: Math.min(Math.max(number(process.env.MONITORING_INTERVAL_MINUTES, 15), 1), 1440),
    initialDelaySeconds: Math.max(number(process.env.MONITORING_INITIAL_DELAY_SECONDS, 30), 0),
    maxTokens: Math.min(Math.max(number(process.env.MONITORING_MAX_TOKENS, 5), 1), 50),
    maxWorkspacesPerTick: Math.min(
      Math.max(number(process.env.MONITORING_MAX_WORKSPACES_PER_TICK, 10), 1),
      100,
    ),
  },
  cacheTtl: {
    tokenMarket: number(process.env.CACHE_TOKEN_MARKET_SECONDS, 300) * 1000,
    tokenInfo: number(process.env.CACHE_TOKEN_INFO_SECONDS, 1800) * 1000,
    pools: number(process.env.CACHE_POOLS_SECONDS, 300) * 1000,
    ohlcv: number(process.env.CACHE_OHLCV_SECONDS, 300) * 1000,
    solana: number(process.env.CACHE_SOLANA_SECONDS, 600) * 1000,
    search: number(process.env.CACHE_SEARCH_SECONDS, 900) * 1000,
  },
  rateLimit: {
    windowMs: number(process.env.RATE_LIMIT_WINDOW_MS, 60_000),
    general: number(process.env.RATE_LIMIT_GENERAL, 120),
    investigation: number(process.env.RATE_LIMIT_INVESTIGATION, 15),
    quotes: number(process.env.RATE_LIMIT_QUOTES, 30),
    agent: number(process.env.RATE_LIMIT_AGENT, 20),
  },
};

export const integrationStatus = () => [
  {
    name: "CoinGecko Onchain",
    configured: env.coingecko.enabled,
    mode: env.coingecko.enabled ? env.coingecko.tier : "geckoterminal-fallback",
    detail: env.coingecko.enabled
      ? `Authenticated ${env.coingecko.tier} API`
      : "No CoinGecko key configured; using CoinGecko's keyless GeckoTerminal onchain API",
  },
  {
    name: "Solana RPC",
    configured: true,
    mode: env.solana.rpcUrl.includes("mainnet") ? "mainnet-beta" : "custom",
    detail: "Mint account, supply and authority verification",
  },
  {
    name: "Supabase",
    configured: env.supabase.enabled,
    mode: env.supabase.enabled ? "service-role" : "memory-fallback",
    detail: env.supabase.enabled
      ? "Persistence enabled for profiles, investigations, watchlists and monitoring"
      : "Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to enable persistence",
  },
  {
    name: "LLM Agent",
    configured: env.llm.enabled,
    mode: env.llm.enabled ? "openai-compatible" : "disabled",
    detail: env.llm.enabled
      ? `OpenAI-compatible model ${env.llm.model} explains verification findings server-side`
      : "Set LLM_API_KEY and LLM_MODEL to enable the LLM; otherwise the agent returns a deterministic evidence summary",
  },
  {
    name: "Monitoring Scheduler",
    configured: env.monitoring.enabled,
    mode: env.monitoring.enabled ? "schedule" : "disabled",
    detail: env.monitoring.enabled
      ? `Periodic watchlist investigations every ${env.monitoring.intervalMinutes} minutes (workspace preferences can override)`
      : "Set MONITORING_ENABLED=1 to enable periodic watchlist checks",
  },
];
