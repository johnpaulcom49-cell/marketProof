import { resolveQuery, registryToken, TOKEN_REGISTRY } from "../config/tokens.js";
import { env } from "../config/env.js";
import { HttpError, badRequest, notFound } from "../utils/httpError.js";
import { logger, safeError } from "../utils/logger.js";
import { asNumber } from "../utils/normalize.js";
import { getTokenMarket, getTokenInfo, getPoolOhlcv, searchPools } from "./onchain.service.js";
import { getMintAccount } from "./solana.service.js";
import { buildQuote, buildReport } from "./report.service.js";
import {
  latestInvestigation,
  latestInvestigations,
  saveInvestigation,
  listWatchlist,
  listMonitoringAlerts,
  getPreferences,
  persistenceStatus,
} from "./supabase.service.js";

const settle = (promise) =>
  promise.then(
    (value) => ({ value, error: null }),
    (error) => ({ value: null, error }),
  );

const errorInfo = (error) => (error ? safeError(error) : null);

/**
 * Run a full investigation: resolve identity, read the mint from Solana, fetch
 * CoinGecko onchain market data + metadata + OHLCV, evaluate, and persist.
 */
export async function investigate(query, { persist = true, workspaceKey = env.workspaceKey } = {}) {
  const identity = resolveQuery(query);
  if (!identity) {
    throw badRequest(
      "Enter a Solana mint address, token ticker or token name. A ticker is only resolved when it is in the canonical registry.",
      { query },
    );
  }

  const [marketResult, infoResult, solanaResult, preferences] = await Promise.all([
    settle(getTokenMarket(identity.mint)),
    settle(getTokenInfo(identity.mint)),
    settle(getMintAccount(identity.mint)),
    getPreferences(workspaceKey),
  ]);

  const errors = {
    market: errorInfo(marketResult.error),
    info: errorInfo(infoResult.error),
    solana: errorInfo(solanaResult.error),
    ohlcv: null,
  };

  const market = marketResult.value;
  const info = infoResult.value;
  const solana = solanaResult.value;

  // A valid mint with no indexed market and no metadata is not investigable.
  const marketNotFound = marketResult.error?.status === 404;
  const infoNotFound = infoResult.error?.status === 404;
  const mintMissing = solana && solana.exists === false;
  const notAMint = solana && solana.exists === true && solana.isMint === false;
  if (mintMissing || notAMint) {
    throw notFound("No SPL token mint exists at that address", { mint: identity.mint });
  }
  if (!market && marketNotFound && infoNotFound) {
    throw notFound("That mint is not indexed by the onchain market provider yet", {
      mint: identity.mint,
    });
  }

  // OHLCV is only available per pool. Use the deepest pool from the market
  // response rather than spending another upstream request listing pools.
  let ohlcv = null;
  const primaryPool = market?.pools?.find((pool) => pool.address);
  if (primaryPool) {
    const ohlcvResult = await settle(
      getPoolOhlcv(primaryPool.address, { timeframe: "hour", aggregate: 1, limit: 24 }),
    );
    ohlcv = ohlcvResult.value;
    errors.ohlcv = errorInfo(ohlcvResult.error);
  }

  // If every provider failed and none had cache, surface the most useful error.
  if (!market && !info && !solana) {
    const rateLimited = [marketResult.error, infoResult.error].find(
      (error) => error?.status === 429,
    );
    if (rateLimited) {
      throw new HttpError(
        429,
        "upstream_rate_limited",
        "The onchain data provider is rate limiting requests. Try again shortly.",
        undefined,
        { expose: true, retryAfter: rateLimited.retryAfter ?? 30 },
      );
    }
    throw new HttpError(
      502,
      "upstream_unavailable",
      "Onchain data providers could not be reached. No report was generated.",
      undefined,
      { expose: true },
    );
  }

  const report = buildReport({
    identity,
    market,
    info,
    solana,
    ohlcv,
    errors,
    preferences,
    query,
  });

  let storage = null;
  if (persist) {
    try {
      const saved = await saveInvestigation(report, { query, workspaceKey });
      storage = { id: saved.id, createdAt: saved.createdAt, mode: persistenceStatus().mode };
    } catch (error) {
      logger.warn("Investigation could not be persisted", { error: safeError(error) });
      storage = { id: null, createdAt: null, mode: persistenceStatus().mode, error: true };
    }
  }

  logger.info("investigation completed", {
    tokenId: report.id,
    mint: report.mint,
    provider: report.provider.onchain,
    verificationStatus: report.verificationStatus,
    coveragePct: report.completeness?.coveragePct ?? null,
    stale: report.provider.stale,
    partial: report.provider.partial,
  });

  return { report, storage };
}

/** Resolve a token and return only market data (no info/OHLCV calls). */
export async function quoteFor(query, { workspaceKey = env.workspaceKey } = {}) {
  const identity = resolveQuery(query);
  if (!identity) return null;

  const [marketResult, solanaResult] = await Promise.all([
    settle(getTokenMarket(identity.mint)),
    settle(getMintAccount(identity.mint)),
  ]);

  if (!marketResult.value) {
    const stored = await latestInvestigation(identity.id, workspaceKey);
    if (stored?.snapshot) {
      return {
        ...stored.snapshot,
        updatedMinsAgo:
          stored.snapshot.updatedMinsAgo ??
          Math.max(0, Math.round((Date.now() - new Date(stored.createdAt).getTime()) / 60_000)),
        staleSnapshot: true,
      };
    }
    if (marketResult.error?.status === 404) {
      throw notFound("Token was not found by the onchain data provider", {
        mint: identity.mint,
      });
    }
    throw marketResult.error;
  }

  return buildQuote({
    identity,
    market: marketResult.value,
    solana: solanaResult.value,
    errors: { solana: errorInfo(solanaResult.error) },
  });
}

export async function quotesFor(ids = [], options = {}) {
  const unique = [...new Set(ids.map((id) => String(id).trim()).filter(Boolean))].slice(0, 12);
  const results = await Promise.all(
    unique.map(async (id) => {
      try {
        return await quoteFor(id, options);
      } catch (error) {
        logger.warn("quote lookup failed", {
          id,
          error: safeError(error),
        });
        return null;
      }
    }),
  );
  return results.filter(Boolean);
}

/** Search the canonical registry first, then the live onchain pool index. */
export async function searchTokens(query, options = {}) {
  const value = String(query ?? "").trim();
  if (!value) return [];

  const direct = resolveQuery(value);
  if (direct) {
    try {
      const quote = await quoteFor(value, options);
      return quote ? [quote] : [];
    } catch (error) {
      if (error.status === 404) return [];
      throw error;
    }
  }

  const normalized = value.toLowerCase().replace(/^\$/, "");
  const registryMatches = TOKEN_REGISTRY.filter(
    (token) =>
      token.symbol.toLowerCase().includes(normalized) ||
      token.name.toLowerCase().includes(normalized) ||
      token.id.includes(normalized),
  ).slice(0, 3);

  const registryQuotes = await Promise.all(
    registryMatches.map(async (token) => {
      try {
        return await quoteFor(token.id, options);
      } catch {
        return null;
      }
    }),
  );

  let poolMatches = [];
  try {
    const result = await searchPools(value, { page: 1 });
    poolMatches = result.pools || [];
  } catch (error) {
    if (!registryQuotes.some(Boolean)) throw error;
    logger.warn("onchain pool search failed; returning registry matches", {
      error: safeError(error),
    });
  }

  const seen = new Set(registryQuotes.filter(Boolean).map((quote) => quote.mint));
  const fromPools = [];
  for (const pool of poolMatches) {
    const base = pool.baseToken;
    if (!base?.address || seen.has(base.address)) continue;
    seen.add(base.address);
    const identity = {
      id: registryToken(base.address)?.id || base.address,
      mint: base.address,
      symbol: registryToken(base.address)?.symbol || base.symbol,
      name: registryToken(base.address)?.name || base.name,
      decimals: base.decimals,
      canonical: Boolean(registryToken(base.address)),
    };
    const quote = buildQuote({
      identity,
      market: {
        token: {
          address: base.address,
          symbol: base.symbol,
          name: base.name,
          decimals: base.decimals,
          priceUsd: asNumber(pool.baseTokenPriceUsd),
          reserveUsd: asNumber(pool.reserveUsd),
          volume24hUsd: asNumber(pool.volume24hUsd),
          marketCapUsd: asNumber(pool.marketCapUsd),
          fdvUsd: asNumber(pool.fdvUsd),
          lastTradeTimestamp: asNumber(pool.lastTradeTimestamp),
        },
        pools: [pool],
        provider: pool.provider,
        providerLabel: "GeckoTerminal (CoinGecko Onchain)",
        keyless: true,
      },
    });
    fromPools.push(quote);
    if (fromPools.length >= 8) break;
  }

  return [...registryQuotes.filter(Boolean), ...fromPools];
}

export async function getReport(query, options = {}) {
  const { report, storage } = await investigate(query, options);
  return { report, storage };
}

export const reportSummary = (report) => {
  const completeness =
    report.completeness || report.verification?.completeness || report.verificationSummary?.completeness || null;
  return {
    id: report.id,
    symbol: report.symbol,
    name: report.name,
    mint: report.mint,
    priceUSD: report.priceUSD,
    change24h: report.change24h,
    volume24hUSD: report.volume24hUSD,
    liquidityUSD: report.liquidityUSD,
    marketCapUSD: report.marketCapUSD,
    score: report.score,
    scoreSemantics: report.scoreSemantics || null,
    confidence: report.confidence,
    verdict: report.verdict,
    verificationStatus:
      report.verificationStatus ||
      report.verification?.overallStatus ||
      report.verificationSummary?.overallStatus ||
      null,
    verificationStatusLabel:
      report.verificationStatusLabel ||
      report.verification?.overallStatusLabel ||
      report.verificationSummary?.overallStatusLabel ||
      null,
    completeness: completeness
      ? {
          totalFindings: completeness.totalFindings,
          completed: completeness.completed,
          failed: completeness.failed,
          verified: completeness.verified,
          warnings: completeness.warnings,
          attentionRequired: completeness.attentionRequired,
          notEnoughData: completeness.notEnoughData,
          notChecked: completeness.notChecked,
          coveragePct: completeness.coveragePct,
          missingFields: completeness.missingFields || [],
        }
      : null,
    updatedMinsAgo: report.updatedMinsAgo,
    spark: report.spark || [],
    provider: report.provider?.onchain || null,
  };
};

/* ------------------------------------------------------------------ */
/* Alerts derived from stored verification findings                    */
/* ------------------------------------------------------------------ */

const SEVERITY_ORDER = { high: 0, medium: 1, low: 2 };

const classificationOf = (item) => {
  if (!item) return null;
  if (item.classification) return item.classification;
  if (item.status === "fail") return "attention_required";
  if (item.status === "warn") return "warning";
  if (item.status === "pass") return "verified";
  return null;
};

const isAlertable = (item) =>
  ["warning", "attention_required"].includes(classificationOf(item));

const alertSeverity = (item) => (classificationOf(item) === "attention_required" ? "high" : "medium");

const findingOrCheck = (snapshot, ids, names = []) => {
  const findings = snapshot.verification?.findings || snapshot.findings || [];
  const byId = ids.map((id) => findings.find((finding) => finding.id === id)).find(Boolean);
  if (byId) return byId;
  return (snapshot.checks || []).find((check) => names.includes(check.name));
};

export function alertsFromInvestigations(rows = [], preferences = null) {
  const staleMins = Number(preferences?.stalePriceAlertMins ?? 15);
  const spreadWarn = Number(preferences?.spreadAlertPct ?? 1);
  const alerts = [];

  for (const row of rows) {
    const snapshot = row.snapshot || {};
    const tokenId = snapshot.id || row.tokenId;
    const createdAt = row.createdAt || snapshot.generatedAt;
    const time = createdAt
      ? `${Math.max(0, Math.round((Date.now() - new Date(createdAt).getTime()) / 60_000))}m ago`
      : "unknown";

    const thresholds = snapshot.verification?.thresholds || snapshot.thresholds || {};
    const freshMaxMinutes = thresholds.price?.freshMaxMinutes ?? staleMins;
    const staleMaxMinutes = thresholds.price?.staleMaxMinutes ?? Math.max(60, staleMins * 4);
    const spreadVerifiedMaxPct = thresholds.price?.spreadVerifiedMaxPct ?? spreadWarn;

    const identity = findingOrCheck(
      snapshot,
      ["identity.mint_exists"],
      ["Mint account resolves on-chain", "Mint account exists as an SPL mint"],
    );
    if (identity && classificationOf(identity) === "attention_required") {
      alerts.push({
        id: `${tokenId}-identity`,
        tokenId,
        symbol: snapshot.symbol || null,
        name: snapshot.name || null,
        severity: "high",
        title: "Identity mismatch",
        detail: identity.summary || identity.observed,
        time,
        createdAt,
      });
    }

    const freshness = findingOrCheck(snapshot, ["price.freshness"], ["Price freshness", "Latest price observation freshness"]);
    if (freshness && isAlertable(freshness)) {
      alerts.push({
        id: `${tokenId}-freshness`,
        tokenId,
        symbol: snapshot.symbol || null,
        name: snapshot.name || null,
        severity: alertSeverity(freshness),
        title: "Stale price observation",
        detail: `${freshness.summary || freshness.observed} Workspace bands: fresh within ${freshMaxMinutes}m; stale beyond ${staleMaxMinutes}m.`,
        time,
        createdAt,
      });
    }

    const spreadCheck = findingOrCheck(
      snapshot,
      ["price.cross_pool_dispersion"],
      ["Cross-source price spread", "Cross-pool price dispersion within one provider snapshot"],
    );
    if (spreadCheck && isAlertable(spreadCheck)) {
      alerts.push({
        id: `${tokenId}-spread`,
        tokenId,
        symbol: snapshot.symbol || null,
        name: snapshot.name || null,
        severity: alertSeverity(spreadCheck),
        title: "Cross-pool price dispersion",
        detail: `${spreadCheck.summary || spreadCheck.observed} Verified band is within ${spreadVerifiedMaxPct}% around the returned-pool median. Pools share one upstream snapshot, so this is not independent provider verification.`,
        time,
        createdAt,
      });
    }

    for (const [findingId, legacyName, alertId, title] of [
      ["liquidity.distribution", "Liquidity depth (top pools)", "liquidity-distribution", "Liquidity concentration"],
      ["liquidity.currentness", null, "liquidity-currentness", "Liquidity timestamp freshness"],
    ]) {
      const liquidityFinding = findingOrCheck(snapshot, [findingId], legacyName ? [legacyName] : []);
      if (liquidityFinding && isAlertable(liquidityFinding)) {
        alerts.push({
          id: `${tokenId}-${alertId}`,
          tokenId,
          symbol: snapshot.symbol || null,
          name: snapshot.name || null,
          severity: alertSeverity(liquidityFinding),
          title,
          detail: liquidityFinding.summary || liquidityFinding.observed,
          time,
          createdAt,
        });
      }
    }
  }

  return alerts.sort(
    (a, b) =>
      SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
      new Date(b.createdAt || 0) - new Date(a.createdAt || 0),
  );
}

export async function getMonitoringAlerts(
  ids = [],
  { workspaceKey = env.workspaceKey } = {},
) {
  const preferences = await getPreferences(workspaceKey);
  const rows = [];
  const targets = ids.length
    ? ids
    : (await listWatchlist(workspaceKey)).map((item) => item.tokenId);

  for (const id of targets.slice(0, 24)) {
    const identity = resolveQuery(id);
    const stored = await latestInvestigation(identity?.id || id, workspaceKey);
    if (stored) rows.push(stored);
  }

  return {
    alerts: alertsFromInvestigations(rows, preferences),
    preferences,
    checked: rows.length,
  };
}

export async function checkWatchlist(
  ids = [],
  { workspaceKey = env.workspaceKey, limit = 3 } = {},
) {
  const targets = [...new Set(ids.map((id) => String(id).trim()).filter(Boolean))].slice(
    0,
    Math.min(Math.max(limit, 1), 5),
  );

  const reports = [];
  const fullReports = [];
  const failures = [];

  for (const id of targets) {
    try {
      const { report } = await investigate(id, { workspaceKey });
      fullReports.push(report);
      reports.push(reportSummary(report));
    } catch (error) {
      failures.push({ id, code: error.code || "unavailable", message: error.message });
    }
  }

  const preferences = await getPreferences(workspaceKey);
  const rows = fullReports.map((report) => ({
    tokenId: report.id,
    snapshot: report,
    createdAt: report.generatedAt,
  }));

  return {
    reports,
    failures,
    alerts: alertsFromInvestigations(rows, preferences),
    preferences,
  };
}

/** Dashboard aggregate from persisted investigations (never triggers live calls). */
export async function getDashboard({ workspaceKey = env.workspaceKey } = {}) {
  // One deduped fetch serves both the top-5 reports and top-8 recent lists
  // (latestInvestigations internally scans the newest 50 rows once).
  const [all, preferences, changeAlerts] = await Promise.all([
    latestInvestigations({ limit: 8, workspaceKey }),
    getPreferences(workspaceKey),
    listMonitoringAlerts({ limit: 50, workspaceKey }),
  ]);

  const reports = all.slice(0, 5).map((row) => reportSummary(row.snapshot || {}));
  const recent = all.map((row) => ({
    tokenId: row.tokenId,
    at: row.createdAt ? new Date(row.createdAt).getTime() : Date.now(),
    token: reportSummary(row.snapshot || {}),
  }));
  const findingAlerts = alertsFromInvestigations(all, preferences);
  const seenAlertIds = new Set();
  const alerts = [...(changeAlerts || []), ...findingAlerts]
    .filter((alert) => {
      const key = alert.id || `${alert.tokenId}|${alert.title}|${alert.createdAt || ""}`;
      if (seenAlertIds.has(key)) return false;
      seenAlertIds.add(key);
      return true;
    })
    .sort(
      (a, b) =>
        (SEVERITY_ORDER[a.severity] ?? 1) - (SEVERITY_ORDER[b.severity] ?? 1) ||
        new Date(b.createdAt || b.currentGeneratedAt || 0) - new Date(a.createdAt || a.currentGeneratedAt || 0),
    );

  return {
    reports,
    alerts,
    recent,
    datasetSize: reports.length,
    persistence: persistenceStatus(),
    note:
      reports.length === 0
        ? "Run an investigation to populate the workspace. The dashboard reads stored findings and never fabricates market snapshots."
        : null,
  };
}
