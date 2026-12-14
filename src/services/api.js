/**
 * API service layer — the single seam between the UI and the live backend.
 *
 * Every function here calls the Express API in `server/`, which in turn uses
 * Solana JSON-RPC and CoinGecko/GeckoTerminal onchain data. No sample data is
 * returned from these functions. The landing page keeps its own clearly
 * labelled preview dataset.
 */
import { getAccessToken } from "./supabase.js";

export const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:4000/api"
).replace(/\/$/, "");

export const LIVE_MODE = true;

async function request(path, options = {}) {
  const { headers, includeMeta = false, ...rest } = options;
  const accessToken = await getAccessToken();
  const response = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(headers || {}),
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error || `Request failed (${response.status})`);
    error.status = response.status;
    error.code = payload.code;
    error.details = payload.details;
    const retryAfterHeader = Number(response.headers.get("Retry-After"));
    error.retryAfter =
      payload.details?.retryAfter ??
      payload.retryAfter ??
      (Number.isFinite(retryAfterHeader) && retryAfterHeader > 0 ? retryAfterHeader : undefined);
    throw error;
  }
  return includeMeta ? payload : payload.data ?? payload;
}

/* ------------------------------------------------------------------ */
/* Token discovery & quotes                                            */
/* ------------------------------------------------------------------ */

export async function searchTokens(query) {
  return request(`/v1/tokens/search?q=${encodeURIComponent(query)}`);
}

export async function getCatalog() {
  return request("/v1/tokens/catalog");
}

export async function getWatchlistQuotes(tokenIds = []) {
  if (!tokenIds.length) return [];
  return request(`/v1/watchlist/quotes?ids=${tokenIds.map(encodeURIComponent).join(",")}`);
}

/* ------------------------------------------------------------------ */
/* Investigations & reports                                            */
/* ------------------------------------------------------------------ */

export async function investigateToken(query) {
  try {
    const response = await request("/v1/investigations", {
      method: "POST",
      body: JSON.stringify({ query }),
      includeMeta: true,
    });
    return response.data ? { ...response.data, storage: response.meta?.storage ?? null } : response;
  } catch (error) {
    // A missing token is an empty result, not a service failure.
    if (error.status === 404) return null;
    throw error;
  }
}

export async function getReport(tokenId) {
  try {
    const response = await request(`/v1/reports/${encodeURIComponent(tokenId)}`, {
      includeMeta: true,
    });
    return response.data ? { ...response.data, storage: response.meta?.storage ?? null } : response;
  } catch (error) {
    if (error.status === 404) return null;
    throw error;
  }
}

export async function getDashboardData() {
  return request("/v1/dashboard");
}

/* ------------------------------------------------------------------ */
/* Watchlist persistence                                               */
/* ------------------------------------------------------------------ */

export async function listWatchlist() {
  return request("/v1/watchlist");
}

export async function addWatchlistItem(token) {
  const body =
    typeof token === "string"
      ? { tokenId: token }
      : { tokenId: token.id, mint: token.mint, symbol: token.symbol, name: token.name };
  return request("/v1/watchlist", { method: "POST", body: JSON.stringify(body) });
}

export async function removeWatchlistItem(tokenId) {
  return request(`/v1/watchlist/${encodeURIComponent(tokenId)}`, { method: "DELETE" });
}

/* ------------------------------------------------------------------ */
/* Monitoring                                                          */
/* ------------------------------------------------------------------ */

export async function getMonitoringAlerts(tokenIds = []) {
  const query = tokenIds.length ? `?ids=${tokenIds.map(encodeURIComponent).join(",")}` : "";
  return request(`/v1/monitoring/alerts${query}`);
}

export async function updateMonitoringPreferences(patch) {
  return request("/v1/monitoring/preferences", {
    method: "PUT",
    body: JSON.stringify(patch),
  });
}

export async function getMonitoringStatus() {
  return request("/v1/monitoring/status");
}

export async function getMonitoringRuns(limit = 10) {
  return request(`/v1/monitoring/runs?limit=${encodeURIComponent(limit)}`);
}

export async function runMonitoringCheck(tokenIds = []) {
  return request("/v1/monitoring/check", {
    method: "POST",
    body: JSON.stringify({ ids: tokenIds }),
  });
}

/* ------------------------------------------------------------------ */
/* Evidence agent                                                      */
/* ------------------------------------------------------------------ */

export async function askReportAgent(tokenId, { question, history = [] } = {}) {
  return request(`/v1/reports/${encodeURIComponent(tokenId)}/agent/ask`, {
    method: "POST",
    body: JSON.stringify({ question, history }),
  });
}

export async function askAgent({ query, tokenId, question, history = [] } = {}) {
  return request("/v1/agent/ask", {
    method: "POST",
    body: JSON.stringify({ query, tokenId, question, history }),
  });
}

export async function getAgentStatus() {
  return request("/v1/agent/status");
}

/* ------------------------------------------------------------------ */
/* Profile                                                             */
/* ------------------------------------------------------------------ */

export async function updateProfile(patch) {
  return request("/v1/profile", { method: "PUT", body: JSON.stringify(patch) });
}

export async function getProfile() {
  return request("/v1/profile");
}

/* ------------------------------------------------------------------ */
/* Integration status                                                  */
/* ------------------------------------------------------------------ */

export async function getMeta() {
  return request("/v1/meta");
}

const STATE_LABEL = {
  "geckoterminal-fallback": "live",
  demo: "live",
  pro: "live",
  "mainnet-beta": "live",
  custom: "live",
  "service-role": "live",
  "memory-fallback": "configured",
  "openai-compatible": "live",
  schedule: "live",
  disabled: "configured",
};

/** Map the server integration report into the badges the UI renders. */
export function integrationSources(meta) {
  const sources = (meta?.integrations || []).map((item) => {
    if (item.name === "Supabase" && meta?.persistence) {
      const stateByMode = {
        supabase: "live",
        memory: "memory",
        unavailable: "unavailable",
      };
      return {
        name: item.name,
        detail: meta.persistence.detail || item.detail,
        state: stateByMode[meta.persistence.mode] || "configured",
      };
    }
    return {
      name: item.name,
      detail: item.detail,
      state: STATE_LABEL[item.mode] || "configured",
    };
  });

  sources.push({
    name: "MarketProof API",
    detail: `${API_BASE} — connected`,
    state: "live",
  });

  return sources;
}
