import { registryTokenByMint } from "../config/tokens.js";
import { poolTokenPrice } from "./verification/price.js";
import {
  countClassifications,
  findingBalancePct,
  rollupClassification,
} from "./verification/finding.js";
import { CLASSIFICATION_LABELS } from "./verification/thresholds.js";
import { evidenceConfidence, runVerification } from "./verification/engine.js";
import { ageMinutesAt, num } from "./verification/stats.js";

/**
 * Adapter between normalised provider responses and the public report shape.
 *
 * The verification calculations live in `server/services/verification/`. This
 * module only selects headline display values, maps findings to the legacy
 * `checks`/`categories` fields used by existing components, and assembles the
 * API response. The authoritative result is `verification`.
 */

export function ageMinutes(timestampSeconds, nowMs = Date.now()) {
  return ageMinutesAt(timestampSeconds, nowMs);
}

export function ageLabel(minutes) {
  if (minutes === null || minutes === undefined || !Number.isFinite(minutes)) return "unknown";
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${Math.round(minutes)}m ago`;
  const hours = minutes / 60;
  if (hours < 24) return `${hours.toFixed(hours < 10 ? 1 : 0)}h ago`;
  return `${(hours / 24).toFixed(1)}d ago`;
}

const poolIncludesMint = (pool, mint) => {
  const base = pool.baseTokenAddress || pool.baseToken?.address;
  const quote = pool.quoteTokenAddress || pool.quoteToken?.address;
  return base === mint || quote === mint || (!base && !quote);
};

const otherSideLabel = (pool, mint) => {
  const base = pool.baseTokenAddress || pool.baseToken?.address;
  const quote = pool.quoteTokenAddress || pool.quoteToken?.address;
  const otherAddress = base === mint ? quote : base;
  const other = registryTokenByMint(otherAddress);
  if (other) return other.symbol;
  const included = base === mint ? pool.quoteToken : pool.baseToken;
  if (included?.symbol) return included.symbol;
  if (otherAddress) return `${otherAddress.slice(0, 4)}…`;
  return "?";
};

function buildCandleSeries(candles = []) {
  const priceHistory = candles
    .filter((candle) => Number.isFinite(candle.close))
    .map((candle) => ({
      t: candle.time ? candle.time.slice(11, 16) : String(candle.timestamp),
      price: candle.close,
      timestamp: candle.timestamp,
    }));
  const spark = priceHistory.slice(-22).map((point) => point.price);
  return { priceHistory, spark };
}

function changeFromCandles(candles = []) {
  const closes = candles.map((candle) => candle.close).filter(Number.isFinite);
  if (closes.length < 2 || closes[0] === 0) return null;
  return ((closes[closes.length - 1] - closes[0]) / closes[0]) * 100;
}

function findingTimeLabel(finding, collectedAtMs) {
  if (!finding.observedAt) return "at collection";
  const observedMs = new Date(finding.observedAt).getTime();
  if (!Number.isFinite(observedMs)) return "at collection";
  return ageLabel(Math.max(0, (collectedAtMs - observedMs) / 60_000));
}

function toLegacyChecks(verification, collectedAtMs) {
  return verification.findings.map((finding) => ({
    id: finding.id,
    module: finding.module,
    name: finding.name,
    classification: finding.classification,
    classificationLabel: finding.classificationLabel,
    status: finding.status,
    severity: finding.severity,
    source: finding.source,
    observed: finding.observed,
    expected: finding.expected,
    time: findingTimeLabel(finding, collectedAtMs),
    summary: finding.summary,
    evidence: finding.evidence,
    observedAt: finding.observedAt,
    collectedAt: finding.collectedAt,
    missingFields: finding.missingFields,
    limitation: finding.limitation,
  }));
}

function categoryFromFindings({ key, label, findings, note }) {
  const classification = rollupClassification(findings);
  return {
    key,
    label,
    // Compatibility field: finding balance for this subset (verified=1,
    // warning=0.5, attention required=0; unevaluated findings excluded).
    score: findingBalancePct(findings) ?? 0,
    status: classification,
    classification,
    classificationLabel: CLASSIFICATION_LABELS[classification],
    coveragePct: findings.length
      ? Math.round(
          (findings.filter((finding) =>
            ["verified", "warning", "attention_required"].includes(finding.classification),
          ).length /
            findings.length) *
            100,
        )
      : 0,
    counts: countClassifications(findings),
    note,
  };
}

function toLegacyCategories(verification) {
  const byId = new Map(verification.findings.map((finding) => [finding.id, finding]));
  const pick = (...ids) => ids.map((id) => byId.get(id)).filter(Boolean);
  return [
    categoryFromFindings({
      key: "identity",
      label: "Token identity",
      findings: verification.modules.identity.findings,
      note: verification.modules.identity.summary,
    }),
    categoryFromFindings({
      key: "freshness",
      label: "Price freshness",
      findings: pick("price.freshness", "price.observations_available"),
      note: byId.get("price.freshness")?.summary || verification.modules.price.summary,
    }),
    categoryFromFindings({
      key: "liquidity",
      label: "Liquidity",
      findings: verification.modules.liquidity.findings,
      note: verification.modules.liquidity.summary,
    }),
    categoryFromFindings({
      key: "activity",
      label: "Trading activity",
      findings: verification.modules.activity.findings,
      note: verification.modules.activity.summary,
    }),
    categoryFromFindings({
      key: "consistency",
      label: "Cross-pool consistency",
      findings: pick(
        "price.cross_pool_dispersion",
        "price.aggregator_pool_alignment",
        "price.candle_alignment",
      ),
      note:
        byId.get("price.cross_pool_dispersion")?.summary || verification.modules.price.summary,
    }),
  ];
}

function overallVerdict(verification) {
  switch (verification.overallStatus) {
    case "verified":
      return "Verified";
    case "warning":
      return "Verified with warnings";
    case "attention_required":
      return "Attention required";
    case "not_enough_data":
      return "Not enough data";
    case "not_checked":
    default:
      return "Not checked";
  }
}

function summarizeReport({ name, verification }) {
  const lead = `${name}: ${overallVerdict(verification)}.`;
  const prioritised = [
    ...verification.findings.filter((finding) => finding.classification === "attention_required"),
    ...verification.findings.filter((finding) => finding.classification === "warning"),
  ];
  const evidence = prioritised.slice(0, 2).map((finding) => finding.summary);
  const completenessNote =
    verification.completeness.couldNotPerform > 0
      ? `${verification.completeness.couldNotPerform} check${verification.completeness.couldNotPerform === 1 ? "" : "s"} could not be performed from the returned data; missing responses are completeness gaps, not token failures.`
      : "All planned checks were evaluable from the returned data.";
  return [lead, ...evidence, completenessNote].filter(Boolean).join(" ");
}

function toLegacySources(verification) {
  const observations = verification.modules.price.metrics.observations || [];
  const aggregator = observations.find((observation) => observation.sourceType === "aggregator_token");
  const candle = observations.find((observation) => observation.sourceType === "ohlcv_candle");
  const pools = observations.filter((observation) => observation.sourceType === "dex_pool").slice(0, 3);
  return [aggregator, ...pools, candle]
    .filter(Boolean)
    .map((observation) => ({
      name: observation.name,
      kind: observation.kind,
      priceUSD: observation.priceUSD,
      freshness: observation.freshness,
      ageMinutes: observation.ageMinutes,
      status: observation.status,
      classification: observation.classification,
      classificationLabel: observation.classificationLabel,
      observedAt: observation.observedAt,
      timestamp: observation.timestamp,
      deviationFromMedianPct: observation.deviationFromMedianPct,
      poolAddress: observation.poolAddress || undefined,
      sourceType: observation.sourceType,
      independent: false,
    }));
}

function compactVerificationSummary(verification) {
  return {
    version: verification.version,
    engine: verification.engine,
    overallStatus: verification.overallStatus,
    overallStatusLabel: verification.overallStatusLabel,
    collectedAt: verification.collectedAt,
    scope: verification.scope,
    completeness: {
      totalFindings: verification.completeness.totalFindings,
      completed: verification.completeness.completed,
      failed: verification.completeness.failed,
      verified: verification.completeness.verified,
      warnings: verification.completeness.warnings,
      attentionRequired: verification.completeness.attentionRequired,
      notEnoughData: verification.completeness.notEnoughData,
      notChecked: verification.completeness.notChecked,
      couldNotPerform: verification.completeness.couldNotPerform,
      coveragePct: verification.completeness.coveragePct,
      findingBalancePct: verification.completeness.findingBalancePct,
      missingFields: verification.completeness.missingFields,
    },
    thresholds: verification.thresholds,
  };
}

export function buildReport({
  identity,
  market = null,
  info = null,
  solana = null,
  ohlcv = null,
  errors = {},
  preferences = null,
  query,
  nowMs = Date.now(),
  collectedAt,
  timeframe = "hour",
}) {
  const collectedAtIso = collectedAt || new Date(nowMs).toISOString();
  const collectedAtMs = new Date(collectedAtIso).getTime();
  const marketToken = market?.token || null;
  const infoToken = info?.token || null;
  const mint = identity.mint;

  const symbol =
    identity.symbol ||
    marketToken?.symbol ||
    infoToken?.symbol ||
    `${mint.slice(0, 4)}…${mint.slice(-4)}`;
  const name =
    identity.name || marketToken?.name || infoToken?.name || `Token ${mint.slice(0, 6)}`;
  // Blockchain fact takes precedence for decimals; external values are reported
  // as cross-check evidence by the verification engine.
  const decimals =
    num(solana?.decimals) ?? num(marketToken?.decimals) ?? num(infoToken?.decimals) ?? null;

  const pools = (market?.pools || [])
    .filter((pool) => poolIncludesMint(pool, mint))
    .sort((a, b) => (b.reserveUsd ?? 0) - (a.reserveUsd ?? 0));
  const primaryPool = pools[0] || null;
  const candles = ohlcv?.candles || [];
  const lastCandle = candles[candles.length - 1] || null;
  const candlePrice = num(lastCandle?.close);
  const marketPrice = num(marketToken?.priceUsd);
  const poolPrices = pools
    .map((pool) => poolTokenPrice(pool, mint))
    .filter((value) => Number.isFinite(value) && value > 0);
  const priceUSD = marketPrice ?? poolPrices[0] ?? candlePrice ?? null;

  const poolLiquidity = pools.reduce((sum, pool) => sum + (num(pool.reserveUsd) ?? 0), 0);
  const liquidityUSD = num(marketToken?.reserveUsd) ?? (poolLiquidity > 0 ? poolLiquidity : null);
  const poolVolume = pools.reduce((sum, pool) => sum + (num(pool.volume24hUsd) ?? 0), 0);
  const volume24hUSD = num(marketToken?.volume24hUsd) ?? (poolVolume > 0 ? poolVolume : null);
  const marketCapUSD =
    num(marketToken?.marketCapUsd) ??
    num(marketToken?.fdvUsd) ??
    num(primaryPool?.marketCapUsd) ??
    num(primaryPool?.fdvUsd) ??
    null;
  const holders = num(infoToken?.holdersCount);

  const verification = runVerification({
    identity,
    market,
    info,
    solana,
    ohlcv,
    errors,
    pools,
    preferences,
    collectedAt: collectedAtIso,
    nowMs: collectedAtMs,
    timeframe,
    poolLabel: (pool) => `${pool.dex?.name || "DEX"} ${symbol} / ${otherSideLabel(pool, mint)}`,
    scope: "full",
  });

  const freshness = verification.modules.price.metrics.newestObservation?.ageMinutes ?? null;
  const change24h =
    (num(primaryPool?.priceChange24hPct) === 0 && changeFromCandles(candles) !== null
      ? changeFromCandles(candles)
      : num(primaryPool?.priceChange24hPct)) ??
    num(marketToken?.priceChange24hPct) ??
    changeFromCandles(candles);

  const checks = toLegacyChecks(verification, collectedAtMs);
  const categories = toLegacyCategories(verification);
  const sources = toLegacySources(verification);
  const score = findingBalancePct(verification.findings) ?? 0;
  const verdict = overallVerdict(verification);
  const confidence = evidenceConfidence(verification.findings, verification.completeness);
  const { priceHistory, spark } = buildCandleSeries(candles);

  const provider = {
    onchain: market?.providerLabel || info?.providerLabel || null,
    market: market?.provider || null,
    info: info?.provider || null,
    ohlcv: ohlcv?.provider || null,
    keyless: market?.keyless ?? info?.keyless ?? null,
    stale: Boolean(market?.stale || info?.stale || ohlcv?.stale),
    cachedAt: market?.cachedAt || info?.cachedAt || ohlcv?.cachedAt || null,
    coingeckoFallback: Boolean(market?.coingeckoFallback),
    partial: verification.completeness.couldNotPerform > 0,
    errors: verification.completeness.providerErrors,
  };

  return {
    id: identity.id,
    symbol,
    name,
    mint,
    decimals,
    priceUSD,
    change24h,
    volume24hUSD,
    liquidityUSD,
    marketCapUSD,
    holders,
    // Compatibility field only: finding balance across evaluable findings.
    // It is not a trust score. Use verification.classification counts and
    // completeness for decisions.
    score,
    scoreSemantics: "finding_balance_compatibility_not_trust_score",
    confidence,
    verdict,
    verificationStatus: verification.overallStatus,
    verificationStatusLabel: verification.overallStatusLabel,
    summary: summarizeReport({ name, verification }),
    updatedMinsAgo: freshness === null ? null : Math.round(freshness),
    generatedAt: collectedAtIso,
    query: query ?? null,
    spark,
    priceHistory,
    sources,
    categories,
    checks,
    findings: verification.findings,
    verification,
    completeness: verification.completeness,
    thresholds: verification.thresholds,
    warnings: verification.warnings,
    onchain: solana
      ? {
          exists: solana.exists,
          isMint: solana.isMint,
          tokenProgram: solana.tokenProgram || null,
          ownerProgram: solana.ownerProgram || null,
          decimals: solana.decimals ?? null,
          supply: solana.supplyUi ?? null,
          supplyRaw: solana.supplyRaw ?? null,
          mintAuthority: solana.mintAuthority ?? null,
          freezeAuthority: solana.freezeAuthority ?? null,
          verifiedSupply: solana.verifiedSupply ?? null,
          slot: solana.slot ?? null,
          fetchedAt: solana.fetchedAt || null,
        }
      : null,
    provider,
  };
}

/** Lightweight quote built from market data only, used by watchlist and search. */
export function buildQuote({
  identity,
  market,
  solana = null,
  errors = {},
  preferences = null,
  nowMs = Date.now(),
  collectedAt,
}) {
  const collectedAtIso = collectedAt || new Date(nowMs).toISOString();
  const collectedAtMs = new Date(collectedAtIso).getTime();
  const marketToken = market?.token || null;
  const mint = identity.mint;
  const pools = (market?.pools || [])
    .filter((pool) => poolIncludesMint(pool, mint))
    .sort((a, b) => (b.reserveUsd ?? 0) - (a.reserveUsd ?? 0));
  const primaryPool = pools[0] || null;
  const poolPrices = pools
    .map((pool) => poolTokenPrice(pool, mint))
    .filter((value) => Number.isFinite(value) && value > 0);
  const priceUSD = num(marketToken?.priceUsd) ?? poolPrices[0] ?? null;
  const liquidityUSD =
    num(marketToken?.reserveUsd) ??
    (pools.reduce((sum, pool) => sum + (num(pool.reserveUsd) ?? 0), 0) || null);
  const volume24hUSD =
    num(marketToken?.volume24hUsd) ??
    (pools.reduce((sum, pool) => sum + (num(pool.volume24hUsd) ?? 0), 0) || null);

  const verification = runVerification({
    identity,
    market,
    info: null,
    solana,
    ohlcv: null,
    errors,
    pools,
    preferences,
    collectedAt: collectedAtIso,
    nowMs: collectedAtMs,
    poolLabel: (pool) => `${pool.dex?.name || "DEX"} ${identity.symbol || marketToken?.symbol || "TOKEN"} / ${otherSideLabel(pool, mint)}`,
    scope: "market-only",
  });

  const freshness = verification.modules.price.metrics.newestObservation?.ageMinutes ?? null;
  const score = findingBalancePct(verification.findings) ?? 0;

  return {
    id: identity.id,
    symbol:
      identity.symbol ||
      marketToken?.symbol ||
      `${mint.slice(0, 4)}…${mint.slice(-4)}`,
    name: identity.name || marketToken?.name || `Token ${mint.slice(0, 6)}`,
    mint,
    priceUSD,
    change24h: num(primaryPool?.priceChange24hPct) ?? num(marketToken?.priceChange24hPct),
    volume24hUSD,
    liquidityUSD,
    marketCapUSD:
      num(marketToken?.marketCapUsd) ??
      num(marketToken?.fdvUsd) ??
      num(primaryPool?.marketCapUsd) ??
      null,
    holders: null,
    score,
    scoreSemantics: "finding_balance_compatibility_not_trust_score",
    confidence: evidenceConfidence(verification.findings, verification.completeness),
    verdict: overallVerdict(verification),
    verificationStatus: verification.overallStatus,
    verificationStatusLabel: verification.overallStatusLabel,
    verificationSummary: compactVerificationSummary(verification),
    updatedMinsAgo: freshness === null ? null : Math.round(freshness),
    spark: [],
    analysis: "market-only",
    provider: {
      onchain: market?.providerLabel || null,
      market: market?.provider || null,
      keyless: market?.keyless ?? null,
      stale: Boolean(market?.stale),
      errors: Object.entries(errors)
        .filter(([, value]) => Boolean(value))
        .map(([source, value]) => ({
          source,
          code: value.code || "unavailable",
          message: value.message || "Provider unavailable",
        })),
    },
  };
}
