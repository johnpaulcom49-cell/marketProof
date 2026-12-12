import { CLASSIFICATION } from "./thresholds.js";
import {
  ageMinutesAt,
  candleBucketSeconds,
  deviationPct,
  isoAt,
  num,
  pctChange,
  robustOutlier,
  spreadAroundMedian,
} from "./stats.js";
import { makeFinding, summarizedModule } from "./finding.js";

const formatAge = (minutes) => {
  if (minutes === null || !Number.isFinite(minutes)) return "unknown";
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${Math.round(minutes)}m ago`;
  const hours = minutes / 60;
  if (hours < 24) return `${hours.toFixed(hours < 10 ? 1 : 0)}h ago`;
  return `${(hours / 24).toFixed(1)}d ago`;
};

const formatPct = (value, digits = 2) =>
  value === null || !Number.isFinite(value) ? "unknown" : `${value.toFixed(digits)}%`;

export function poolTokenPrice(pool, mint) {
  if (!pool) return null;
  const base = pool.baseTokenAddress || pool.baseToken?.address;
  const quote = pool.quoteTokenAddress || pool.quoteToken?.address;
  if (base === mint) return num(pool.baseTokenPriceUsd);
  if (quote === mint) return num(pool.quoteTokenPriceUsd);
  return num(pool.baseTokenPriceUsd) ?? num(pool.tokenPriceUsd);
}

function freshnessClassification(ageMinutes, thresholds) {
  if (ageMinutes === null) return CLASSIFICATION.NOT_CHECKED;
  if (ageMinutes <= thresholds.price.freshMaxMinutes) return CLASSIFICATION.VERIFIED;
  if (ageMinutes <= thresholds.price.staleMaxMinutes) return CLASSIFICATION.WARNING;
  return CLASSIFICATION.ATTENTION_REQUIRED;
}

function dispersionClassification(spreadPct, thresholds) {
  if (spreadPct === null) return CLASSIFICATION.NOT_ENOUGH_DATA;
  if (spreadPct <= thresholds.price.spreadVerifiedMaxPct) return CLASSIFICATION.VERIFIED;
  if (spreadPct <= thresholds.price.spreadAttentionMaxPct) return CLASSIFICATION.WARNING;
  return CLASSIFICATION.ATTENTION_REQUIRED;
}

export function buildPriceObservations({
  mint,
  marketToken = null,
  pools = [],
  candles = [],
  providerLabel = "Onchain market provider",
  ohlcvProviderLabel = "Onchain OHLCV provider",
  timeframe = "hour",
  poolLabel,
  nowMs = Date.now(),
}) {
  const observations = [];

  if (num(marketToken?.priceUsd) !== null) {
    observations.push({
      key: "market-token",
      name: providerLabel,
      kind: "Aggregator token observation",
      sourceType: "aggregator_token",
      independent: false,
      priceUSD: num(marketToken.priceUsd),
      timestamp: num(marketToken.lastTradeTimestamp),
      observedAt: isoAt(marketToken.lastTradeTimestamp),
      ageMinutes: ageMinutesAt(marketToken.lastTradeTimestamp, nowMs),
      poolAddress: null,
      dex: null,
    });
  }

  pools.forEach((pool, index) => {
    const price = poolTokenPrice(pool, mint);
    if (price === null || price <= 0) return;
    observations.push({
      key: `pool:${pool.address || index}`,
      name: poolLabel ? poolLabel(pool) : pool.name || pool.dex?.name || "DEX pool",
      kind: "DEX pool observation returned by provider",
      sourceType: "dex_pool",
      independent: false,
      priceUSD: price,
      timestamp: num(pool.lastTradeTimestamp),
      observedAt: isoAt(pool.lastTradeTimestamp),
      ageMinutes: ageMinutesAt(pool.lastTradeTimestamp, nowMs),
      poolAddress: pool.address || null,
      dex: pool.dex?.name || pool.dex?.id || null,
      reserveUsd: num(pool.reserveUsd),
      volume24hUsd: num(pool.volume24hUsd),
    });
  });

  const sortedCandles = [...candles]
    .filter((candle) => num(candle.close) !== null)
    .sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0));
  const lastCandle = sortedCandles[sortedCandles.length - 1];
  if (lastCandle && num(lastCandle.close) !== null) {
    const bucketSeconds = candleBucketSeconds(timeframe);
    const observedTimestamp = num(lastCandle.timestamp) + bucketSeconds;
    observations.push({
      key: "ohlcv-last-close",
      name: "Primary-pool OHLCV last close",
      kind: `${ohlcvProviderLabel} ${timeframe} candle observation`,
      sourceType: "ohlcv_candle",
      independent: false,
      priceUSD: num(lastCandle.close),
      timestamp: observedTimestamp,
      bucketStartTimestamp: num(lastCandle.timestamp),
      observedAt: isoAt(observedTimestamp),
      ageMinutes: ageMinutesAt(observedTimestamp, nowMs),
      poolAddress: null,
      dex: null,
    });
  }

  return observations;
}

export function analyzePrice({
  mint,
  marketToken = null,
  pools = [],
  candles = [],
  providerLabel = "Onchain market provider",
  ohlcvProviderLabel = "Onchain OHLCV provider",
  timeframe = "hour",
  poolLabel,
  errors = {},
  thresholds,
  collectedAt,
  nowMs = Date.now(),
}) {
  const findings = [];
  const observations = buildPriceObservations({
    mint,
    marketToken,
    pools,
    candles,
    providerLabel,
    ohlcvProviderLabel,
    timeframe,
    poolLabel,
    nowMs,
  });
  const poolObservations = observations.filter((observation) => observation.sourceType === "dex_pool");
  const poolSpread = spreadAroundMedian(poolObservations.map((observation) => observation.priceUSD));
  const marketPrice = num(marketToken?.priceUsd);
  const marketVsPoolMedianPct =
    marketPrice !== null && poolSpread.median !== null ? deviationPct(marketPrice, poolSpread.median) : null;

  const candleObs = observations.find((observation) => observation.sourceType === "ohlcv_candle") || null;
  const candleVsPoolMedianPct =
    candleObs && poolSpread.median !== null ? deviationPct(candleObs.priceUSD, poolSpread.median) : null;

  findings.push(
    makeFinding({
      id: "price.observations_available",
      module: "price",
      name: "Price observations returned",
      classification: observations.length ? CLASSIFICATION.VERIFIED : CLASSIFICATION.NOT_ENOUGH_DATA,
      summary: observations.length
        ? `${observations.length} priced observation${observations.length === 1 ? "" : "s"} were returned for this snapshot.`
        : "No priced token, pool or candle observation was returned.",
      source: providerLabel,
      observed: observations.length ? `${observations.length} observations` : "No price observations",
      expected: "At least one timestamped price observation",
      observedAt: collectedAt,
      collectedAt,
      evidence: { observationCount: observations.length, poolObservationCount: poolObservations.length },
      missingFields: observations.length ? [] : ["price_observations"],
    }),
  );

  const timestamped = observations.filter((observation) => observation.timestamp !== null);
  const newest = timestamped.reduce(
    (best, observation) => (!best || observation.timestamp > best.timestamp ? observation : best),
    null,
  );
  const newestAge = newest?.ageMinutes ?? null;
  const freshClass = freshnessClassification(newestAge, thresholds);
  findings.push(
    makeFinding({
      id: "price.freshness",
      module: "price",
      name: "Latest price observation freshness",
      classification: freshClass,
      summary: !newest
        ? "No returned price observation included a usable timestamp, so freshness could not be checked."
        : freshClass === CLASSIFICATION.VERIFIED
          ? `Newest returned observation is ${formatAge(newestAge)} (${newest.name}).`
          : freshClass === CLASSIFICATION.WARNING
            ? `Newest returned observation is ${formatAge(newestAge)} (${newest.name}), beyond the workspace fresh band.`
            : `Newest returned observation is ${formatAge(newestAge)} (${newest.name}), beyond the workspace stale band.`,
      source: newest?.name || providerLabel,
      observed: newest ? `${newest.name} · ${formatAge(newestAge)} · ${newest.observedAt}` : "No observation timestamp returned",
      expected: `Newest observation within ${thresholds.price.freshMaxMinutes}m (verified) or ${thresholds.price.staleMaxMinutes}m (warning)`,
      observedAt: newest?.observedAt || collectedAt,
      collectedAt,
      evidence: {
        newestObservation: newest
          ? { name: newest.name, kind: newest.kind, timestamp: newest.timestamp, observedAt: newest.observedAt, ageMinutes: newestAge }
          : null,
        timestampedObservationCount: timestamped.length,
        thresholds: {
          freshMaxMinutes: thresholds.price.freshMaxMinutes,
          staleMaxMinutes: thresholds.price.staleMaxMinutes,
        },
      },
      missingFields: newest ? [] : ["price_observation_timestamps"],
      limitation: "Freshness describes the newest returned observation only; it does not prove every venue is equally current.",
    }),
  );

  const dispersionClass = dispersionClassification(poolSpread.spreadPct, thresholds);
  findings.push(
    makeFinding({
      id: "price.cross_pool_dispersion",
      module: "price",
      name: "Cross-pool price dispersion within one provider snapshot",
      classification: poolObservations.length < 2 ? CLASSIFICATION.NOT_ENOUGH_DATA : dispersionClass,
      summary:
        poolObservations.length < 2
          ? "Fewer than two returned pools had a usable token price, so dispersion could not be calculated."
          : dispersionClass === CLASSIFICATION.VERIFIED
            ? `Returned pool prices span ${formatPct(poolSpread.spreadPct)} around their median.`
            : dispersionClass === CLASSIFICATION.WARNING
              ? `Returned pool prices span ${formatPct(poolSpread.spreadPct)} around their median, above the verified band.`
              : `Returned pool prices span ${formatPct(poolSpread.spreadPct)} around their median, above the attention band.`,
      source: providerLabel,
      observed:
        poolObservations.length < 2
          ? `${poolObservations.length} priced pool observation${poolObservations.length === 1 ? "" : "s"}`
          : `${formatPct(poolSpread.spreadPct)} spread · median ${poolSpread.median} · min ${poolSpread.min} · max ${poolSpread.max}`,
      expected: `Spread within ${thresholds.price.spreadVerifiedMaxPct}% (verified) or ${thresholds.price.spreadAttentionMaxPct}% (warning)`,
      observedAt: newest?.observedAt || collectedAt,
      collectedAt,
      evidence: {
        poolObservations: poolObservations.map((observation) => ({
          name: observation.name,
          poolAddress: observation.poolAddress,
          priceUSD: observation.priceUSD,
          deviationFromMedianPct:
            poolSpread.median === null ? null : deviationPct(observation.priceUSD, poolSpread.median),
          observedAt: observation.observedAt,
        })),
        spread: poolSpread,
        sameUpstream: true,
      },
      missingFields: poolObservations.length < 2 ? ["priced_pool_observations"] : [],
      limitation:
        "Pools were returned by the same upstream provider snapshot. Dispersion is an internal-consistency calculation, not independent verification of that provider.",
    }),
  );

  findings.push(
    makeFinding({
      id: "price.aggregator_pool_alignment",
      module: "price",
      name: "Aggregator token price vs returned pool median",
      classification:
        marketPrice === null || poolSpread.median === null
          ? CLASSIFICATION.NOT_ENOUGH_DATA
          : dispersionClassification(marketVsPoolMedianPct, thresholds),
      summary:
        marketPrice === null || poolSpread.median === null
          ? "Aggregator price or pool median was unavailable, so alignment could not be calculated."
          : `Aggregator token price differs from the returned-pool median by ${formatPct(marketVsPoolMedianPct)}.`,
      source: providerLabel,
      observed:
        marketPrice === null || poolSpread.median === null
          ? "Missing aggregator price or priced pools"
          : `${marketPrice} vs median ${poolSpread.median} (${formatPct(marketVsPoolMedianPct)})`,
      expected: `Within ${thresholds.price.spreadVerifiedMaxPct}% (verified) or ${thresholds.price.spreadAttentionMaxPct}% (warning)`,
      observedAt: newest?.observedAt || collectedAt,
      collectedAt,
      evidence: { marketPriceUSD: marketPrice, poolMedianUSD: poolSpread.median, deviationPct: marketVsPoolMedianPct },
      missingFields: marketPrice === null || poolSpread.median === null ? ["aggregator_or_pool_price"] : [],
      limitation: "The aggregator token price and pool observations come from the same provider snapshot in this investigation.",
    }),
  );

  findings.push(
    makeFinding({
      id: "price.candle_alignment",
      module: "price",
      name: "Latest OHLCV close vs returned pool median",
      classification:
        !candleObs || poolSpread.median === null
          ? CLASSIFICATION.NOT_ENOUGH_DATA
          : dispersionClassification(candleVsPoolMedianPct, thresholds),
      summary:
        !candleObs
          ? "No OHLCV last close was returned for alignment."
          : poolSpread.median === null
            ? "OHLCV close was returned, but no pool median was available for comparison."
            : `Latest OHLCV close differs from the returned-pool median by ${formatPct(candleVsPoolMedianPct)}.`,
      source: ohlcvProviderLabel,
      observed:
        !candleObs
          ? "OHLCV unavailable"
          : `${candleObs.priceUSD} vs median ${poolSpread.median ?? "unknown"} (${formatPct(candleVsPoolMedianPct)})`,
      expected: `Within ${thresholds.price.spreadVerifiedMaxPct}% (verified) or ${thresholds.price.spreadAttentionMaxPct}% (warning)`,
      observedAt: candleObs?.observedAt || collectedAt,
      collectedAt,
      evidence: {
        candleCloseUSD: candleObs?.priceUSD ?? null,
        candleObservedAt: candleObs?.observedAt ?? null,
        poolMedianUSD: poolSpread.median,
        deviationPct: candleVsPoolMedianPct,
      },
      missingFields: !candleObs ? ["ohlcv_last_close"] : poolSpread.median === null ? ["priced_pool_observations"] : [],
    }),
  );

  const sortedCandles = [...candles]
    .filter((candle) => num(candle.close) !== null && num(candle.timestamp) !== null)
    .sort((a, b) => a.timestamp - b.timestamp);
  const closes = sortedCandles.map((candle) => num(candle.close));
  const returns = closes.slice(1).map((close, index) => pctChange(close, closes[index]));
  const latestReturn = returns[returns.length - 1] ?? null;
  const baselineReturns = returns.slice(0, -1);
  const outlier =
    latestReturn === null
      ? null
      : robustOutlier(latestReturn, baselineReturns, thresholds.price.unusualMove.robustZThreshold);
  const enoughCandles = closes.length >= thresholds.price.unusualMove.minCandles && baselineReturns.length >= 3;
  findings.push(
    makeFinding({
      id: "price.unusual_hourly_move",
      module: "price",
      name: "Unusual hourly price move vs candle baseline",
      classification: !enoughCandles
        ? CLASSIFICATION.NOT_ENOUGH_DATA
        : outlier?.isOutlier
          ? CLASSIFICATION.WARNING
          : CLASSIFICATION.VERIFIED,
      summary: !enoughCandles
        ? `Only ${closes.length} usable closes were returned; at least ${thresholds.price.unusualMove.minCandles} are required for a baseline comparison.`
        : outlier?.isOutlier
          ? `Latest hourly return ${formatPct(latestReturn)} is a robust outlier versus the preceding returns in this candle series.`
          : `Latest hourly return ${formatPct(latestReturn)} is within the robust baseline band for this candle series.`,
      source: ohlcvProviderLabel,
      observed: enoughCandles
        ? `latest ${formatPct(latestReturn)} · baseline median ${formatPct(outlier.median)} · robust z ${outlier.z === null ? "undefined (zero MAD)" : outlier.z.toFixed(2)}`
        : `${closes.length} usable closes`,
      expected: `Robust |z| < ${thresholds.price.unusualMove.robustZThreshold} versus preceding hourly returns`,
      observedAt: sortedCandles[sortedCandles.length - 1]
        ? isoAt(num(sortedCandles[sortedCandles.length - 1].timestamp) + candleBucketSeconds(timeframe))
        : collectedAt,
      collectedAt,
      evidence: {
        candleCount: closes.length,
        latestReturnPct: latestReturn,
        baselineReturnCount: baselineReturns.length,
        baselineMedianReturnPct: outlier?.median ?? null,
        baselineMadPct: outlier?.mad ?? null,
        robustZ: outlier?.z ?? null,
        isOutlier: outlier?.isOutlier ?? null,
        firstToLastChangePct:
          closes.length > 1 ? pctChange(closes[closes.length - 1], closes[0]) : null,
      },
      missingFields: enoughCandles ? [] : ["sufficient_hourly_closes_for_baseline"],
      limitation: "An unusual move relative to a 24-candle baseline is descriptive only. It is not evidence of manipulation or fraud.",
    }),
  );

  const enrichedObservations = observations.map((observation) => {
    const dev =
      observation.sourceType === "dex_pool" && poolSpread.median !== null
        ? deviationPct(observation.priceUSD, poolSpread.median)
        : observation.sourceType === "aggregator_token" && poolSpread.median !== null
          ? deviationPct(observation.priceUSD, poolSpread.median)
          : null;
    const classification =
      observation.sourceType === "dex_pool"
        ? poolObservations.length >= 2
          ? dispersionClassification(dev, thresholds)
          : CLASSIFICATION.NOT_ENOUGH_DATA
        : freshnessClassification(observation.ageMinutes, thresholds);
    return {
      ...observation,
      deviationFromMedianPct: dev,
      classification,
      classificationLabel:
        classification === CLASSIFICATION.VERIFIED
          ? "Verified"
          : classification === CLASSIFICATION.ATTENTION_REQUIRED
            ? "Attention required"
            : classification === CLASSIFICATION.WARNING
              ? "Warning"
              : classification === CLASSIFICATION.NOT_ENOUGH_DATA
                ? "Not enough data"
                : "Not checked",
      status:
        classification === CLASSIFICATION.VERIFIED
          ? "pass"
          : classification === CLASSIFICATION.ATTENTION_REQUIRED
            ? "fail"
            : "warn",
      freshness: formatAge(observation.ageMinutes),
    };
  });

  return summarizedModule({
    key: "price",
    label: "Price integrity",
    findings,
    summary: findings.find((finding) => finding.id === "price.cross_pool_dispersion")?.summary,
    limitations: [
      "Returned pool prices share one upstream provider in this snapshot; cross-pool dispersion is not independent verification of that provider.",
      "Pool price observations are timestamped by last trade where returned; executable quotes were not collected.",
    ],
    metrics: {
      observationCount: observations.length,
      poolObservationCount: poolObservations.length,
      referenceMedianUSD: poolSpread.median,
      poolSpread,
      marketPriceUSD: marketPrice,
      marketVsPoolMedianDeviationPct: marketVsPoolMedianPct,
      candleCloseUSD: candleObs?.priceUSD ?? null,
      candleVsPoolMedianDeviationPct: candleVsPoolMedianPct,
      newestObservation: newest
        ? { name: newest.name, observedAt: newest.observedAt, timestamp: newest.timestamp, ageMinutes: newestAge }
        : null,
      latestHourlyReturnPct: latestReturn,
      candleCount: closes.length,
      observations: enrichedObservations,
      errors: errors.ohlcv ? [errors.ohlcv] : [],
    },
  });
}
