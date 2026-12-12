import { CLASSIFICATION, CLASSIFICATION_LABELS, resolveThresholds } from "./thresholds.js";
import { analyzeIdentity } from "./identity.js";
import { analyzePrice } from "./price.js";
import { analyzeLiquidity } from "./liquidity.js";
import { analyzeActivity } from "./activity.js";
import {
  countClassifications,
  evidenceCoveragePct,
  findingBalancePct,
  makeFinding,
  rollupClassification,
  summarizedModule,
} from "./finding.js";

/**
 * Verification engine.
 *
 * Pure orchestration over already-normalised provider responses. It does not
 * fetch data, invent missing values, or treat a missing response as a token
 * problem. The same function is used by the React report API and developer API.
 */

const sourceStatus = (available) => (available ? "available" : "unavailable");

function buildSourcesUsed({ market, info, ohlcv, solana, errors, collectedAt, modules }) {
  const marketToken = market?.token || null;
  const lastCandle = ohlcv?.candles?.[ohlcv.candles.length - 1] || null;
  return [
    {
      key: "solana_rpc",
      name: "Solana JSON-RPC",
      kind: "blockchain_rpc",
      status: sourceStatus(Boolean(solana)),
      collectedAt: solana?.fetchedAt || collectedAt,
      latestDataAt: solana?.fetchedAt || null,
      endpoints: ["getAccountInfo", "getTokenSupply"],
      error: errors.solana
        ? { code: errors.solana.code || "unavailable", message: errors.solana.message || "Unavailable" }
        : null,
    },
    {
      key: "onchain_token_market",
      name: market?.providerLabel || "CoinGecko/GeckoTerminal onchain token market",
      kind: "market_aggregator",
      status: sourceStatus(Boolean(market)),
      collectedAt: market?.cachedAt || collectedAt,
      latestDataAt: marketToken?.lastTradeAt || null,
      endpoints: ["GET /onchain/networks/solana/tokens/{mint}?include=top_pools"],
      error: errors.market
        ? { code: errors.market.code || "unavailable", message: errors.market.message || "Unavailable" }
        : null,
    },
    {
      key: "onchain_token_info",
      name: info?.providerLabel || "CoinGecko/GeckoTerminal onchain token info",
      kind: "market_metadata",
      status: sourceStatus(Boolean(info)),
      collectedAt: info?.cachedAt || collectedAt,
      latestDataAt: null,
      endpoints: ["GET /onchain/networks/solana/tokens/{mint}/info"],
      error: errors.info
        ? { code: errors.info.code || "unavailable", message: errors.info.message || "Unavailable" }
        : null,
    },
    {
      key: "onchain_pool_ohlcv",
      name: ohlcv?.providerLabel || "CoinGecko/GeckoTerminal pool OHLCV",
      kind: "market_candles",
      status: sourceStatus(Boolean(ohlcv)),
      collectedAt: ohlcv?.cachedAt || collectedAt,
      latestDataAt: lastCandle?.time || null,
      endpoints: ["GET /onchain/networks/solana/pools/{address}/ohlcv/hour"],
      error: errors.ohlcv
        ? { code: errors.ohlcv.code || "unavailable", message: errors.ohlcv.message || "Unavailable" }
        : null,
    },
  ].map((source) => ({
    ...source,
    // Keep the original investigation scope explicit for quote summaries where
    // info/OHLCV were intentionally not collected.
    note:
      source.key === "onchain_token_info" && !info && modules?.identity?.metrics?.externalMetadata?.info == null
        ? undefined
        : source.note,
  }));
}

function buildDataQualityModule({ findingsContext, sourcesUsed, collectedAt }) {
  const availableGroups = sourcesUsed.filter((source) => source.status === "available").length;
  const failedSources = sourcesUsed.filter((source) => source.status !== "available");
  const classification =
    availableGroups === sourcesUsed.length
      ? CLASSIFICATION.VERIFIED
      : availableGroups >= 2
        ? CLASSIFICATION.WARNING
        : availableGroups === 1
          ? CLASSIFICATION.NOT_ENOUGH_DATA
          : CLASSIFICATION.NOT_CHECKED;

  const finding = makeFinding({
    id: "data_quality.source_availability",
    module: "dataQuality",
    name: "Source availability for this investigation",
    classification,
    summary:
      classification === CLASSIFICATION.VERIFIED
        ? "All planned source groups returned data for this snapshot."
        : availableGroups >= 2
          ? "The snapshot is partial: some planned source groups were unavailable, so affected checks are marked not enough data or not checked."
          : "Too few source groups returned data for a complete investigation.",
    source: sourcesUsed.map((source) => source.name).join(" · "),
    observed: sourcesUsed.map((source) => `${source.name}: ${source.status}`).join(" · "),
    expected: "Solana RPC, market, token-info and OHLCV source groups available where planned",
    observedAt: collectedAt,
    collectedAt,
    evidence: { sourcesUsed, availableGroupCount: availableGroups },
    missingFields: failedSources.map((source) => `source:${source.key}`),
    limitation: "Unavailable sources reduce completeness; they do not by themselves prove a token or market problem.",
  });

  return summarizedModule({
    key: "dataQuality",
    label: "Data completeness",
    findings: [finding],
    limitations: ["Completeness describes returned evidence coverage for this snapshot, not token quality."],
    metrics: { sourcesUsed, availableGroupCount: availableGroups, ...findingsContext },
  });
}

export function runVerification({
  identity,
  market = null,
  info = null,
  solana = null,
  ohlcv = null,
  errors = {},
  pools = null,
  preferences = null,
  collectedAt,
  nowMs = Date.now(),
  timeframe = "hour",
  poolLabel,
  scope = "full",
}) {
  const collectedAtIso = collectedAt || new Date(nowMs).toISOString();
  const thresholds = resolveThresholds(preferences || {});
  const resolvedPools = pools || market?.pools || [];
  const marketToken = market?.token || null;
  const infoToken = info?.token || null;
  const candles = ohlcv?.candles || [];
  const marketProviderLabel = market?.providerLabel || "Onchain market provider";
  const infoProviderLabel = info?.providerLabel || "Onchain token-info provider";
  const ohlcvProviderLabel = ohlcv?.providerLabel || "Onchain OHLCV provider";

  const identityModule = analyzeIdentity({
    identity,
    solana,
    marketToken,
    infoToken,
    marketProviderLabel,
    infoProviderLabel,
    errors,
    thresholds,
    collectedAt: collectedAtIso,
  });

  const priceModule = analyzePrice({
    mint: identity.mint,
    marketToken,
    pools: resolvedPools,
    candles,
    providerLabel: marketProviderLabel,
    ohlcvProviderLabel,
    timeframe,
    poolLabel,
    errors,
    thresholds,
    collectedAt: collectedAtIso,
    nowMs,
  });

  const liquidityModule = analyzeLiquidity({
    pools: resolvedPools,
    marketToken,
    providerLabel: marketProviderLabel,
    thresholds,
    collectedAt: collectedAtIso,
    nowMs,
  });

  const activityModule = analyzeActivity({
    pools: resolvedPools,
    candles,
    marketToken,
    infoToken,
    providerLabel: marketProviderLabel,
    ohlcvProviderLabel,
    timeframe,
    thresholds,
    collectedAt: collectedAtIso,
    nowMs,
  });

  const preliminaryModules = {
    identity: identityModule,
    price: priceModule,
    liquidity: liquidityModule,
    activity: activityModule,
  };

  const sourcesUsed = buildSourcesUsed({
    market,
    info,
    ohlcv,
    solana,
    errors,
    collectedAt: collectedAtIso,
    modules: preliminaryModules,
  });

  const dataQualityModule = buildDataQualityModule({
    findingsContext: { scope },
    sourcesUsed,
    collectedAt: collectedAtIso,
  });

  const modules = {
    ...preliminaryModules,
    dataQuality: dataQualityModule,
  };

  const findings = Object.values(modules).flatMap((module) => module.findings);
  const counts = countClassifications(findings);
  const completed = counts.verified + counts.warning + counts.attention_required;
  const couldNotPerform = counts.not_enough_data + counts.not_checked;
  const missingFields = [...new Set(findings.flatMap((finding) => finding.missingFields || []))];
  const overallStatus = rollupClassification(findings);
  const coveragePct = evidenceCoveragePct(findings);
  const balancePct = findingBalancePct(findings);

  const completeness = {
    status: overallStatus,
    statusLabel: CLASSIFICATION_LABELS[overallStatus],
    collectedAt: collectedAtIso,
    scope,
    totalFindings: findings.length,
    completed,
    failed: counts.attention_required,
    verified: counts.verified,
    warnings: counts.warning,
    attentionRequired: counts.attention_required,
    notEnoughData: counts.not_enough_data,
    notChecked: counts.not_checked,
    couldNotPerform,
    coveragePct,
    findingBalancePct: balancePct,
    missingFields,
    sourcesUsed,
    providerErrors: Object.entries(errors)
      .filter(([, value]) => Boolean(value))
      .map(([source, value]) => ({
        source,
        code: value.code || "unavailable",
        message: value.message || "Provider unavailable",
      })),
    note:
      couldNotPerform > 0
        ? "Some checks could not be performed from returned data. Missing responses are treated as completeness gaps, not token failures."
        : "All planned checks were evaluable from returned data.",
  };

  const warnings = findings
    .filter(
      (finding) =>
        finding.classification === CLASSIFICATION.WARNING ||
        finding.classification === CLASSIFICATION.ATTENTION_REQUIRED,
    )
    .map((finding) => ({
      id: finding.id,
      module: finding.module,
      name: finding.name,
      classification: finding.classification,
      classificationLabel: finding.classificationLabel,
      severity: finding.severity,
      summary: finding.summary,
      source: finding.source,
      observed: finding.observed,
      expected: finding.expected,
      observedAt: finding.observedAt,
    }));

  return {
    version: "1.0.0",
    engine: "marketproof-verification",
    collectedAt: collectedAtIso,
    scope,
    thresholds,
    overallStatus,
    overallStatusLabel: CLASSIFICATION_LABELS[overallStatus],
    modules,
    findings,
    completeness,
    warnings,
    limitations: [...new Set(Object.values(modules).flatMap((module) => module.limitations || []))],
    summary: {
      identity: identityModule.summary,
      price: priceModule.summary,
      liquidity: liquidityModule.summary,
      activity: activityModule.summary,
      dataQuality: dataQualityModule.summary,
    },
  };
}

export function evidenceConfidence(findings = [], completeness = null) {
  const coverage = completeness?.coveragePct ?? evidenceCoveragePct(findings);
  const counts = countClassifications(findings);
  if (coverage >= 80 && counts.attention_required === 0) return "High";
  if (coverage >= 80) return "High";
  if (coverage >= 50) return "Medium";
  return "Low";
}

export function findingBalance(findings = []) {
  return findingBalancePct(findings);
}
