import { CLASSIFICATION } from "./thresholds.js";
import { candleBucketSeconds, concentration, isoAt, num, robustOutlier } from "./stats.js";
import { makeFinding, summarizedModule } from "./finding.js";

const formatPct = (value, digits = 1) =>
  value === null || !Number.isFinite(value) ? "unknown" : `${value.toFixed(digits)}%`;

const formatMoney = (value) => {
  if (value === null || !Number.isFinite(value)) return "unknown";
  if (Math.abs(value) >= 1e9) return `$${(value / 1e9).toFixed(2)}B`;
  if (Math.abs(value) >= 1e6) return `$${(value / 1e6).toFixed(2)}M`;
  if (Math.abs(value) >= 1e3) return `$${(value / 1e3).toFixed(1)}K`;
  return `$${value.toFixed(2)}`;
};

function aggregateTransactions(pools = []) {
  const rows = pools.map((pool) => pool.transactions24h).filter(Boolean);
  if (!rows.length) return null;
  let buys = 0;
  let sells = 0;
  let buyers = 0;
  let sellers = 0;
  let uniqueTradersMax = null;
  let hasCoreCounts = false;
  for (const row of rows) {
    if (num(row.buys) !== null || num(row.sells) !== null) hasCoreCounts = true;
    buys += num(row.buys) ?? 0;
    sells += num(row.sells) ?? 0;
    buyers += num(row.buyers) ?? 0;
    sellers += num(row.sellers) ?? 0;
    const unique = num(row.uniqueTraders);
    if (unique !== null) uniqueTradersMax = uniqueTradersMax === null ? unique : Math.max(uniqueTradersMax, unique);
  }
  return {
    buys,
    sells,
    buyers,
    sellers,
    uniqueTradersMaxPerPool: uniqueTradersMax,
    total: buys + sells,
    hasCoreCounts,
    poolCount: rows.length,
  };
}

export function analyzeActivity({
  pools = [],
  candles = [],
  marketToken = null,
  infoToken = null,
  providerLabel = "Onchain market provider",
  ohlcvProviderLabel = "Onchain OHLCV provider",
  timeframe = "hour",
  thresholds,
  collectedAt,
  nowMs = Date.now(),
}) {
  const findings = [];
  const transactions = aggregateTransactions(pools);
  const providerVolume = num(marketToken?.volume24hUsd);
  const poolVolumeRows = pools
    .map((pool) => ({ pool, volumeUsd: num(pool.volume24hUsd) }))
    .filter((row) => row.volumeUsd !== null && row.volumeUsd >= 0);
  const returnedPoolVolume = poolVolumeRows.length
    ? poolVolumeRows.reduce((sum, row) => sum + row.volumeUsd, 0)
    : null;
  const volumeValue = providerVolume ?? returnedPoolVolume;

  findings.push(
    makeFinding({
      id: "activity.observations_available",
      module: "activity",
      name: "Trading activity returned for the snapshot",
      classification: volumeValue !== null || transactions?.hasCoreCounts ? CLASSIFICATION.VERIFIED : CLASSIFICATION.NOT_ENOUGH_DATA,
      summary:
        volumeValue !== null || transactions?.hasCoreCounts
          ? `24h activity was returned${providerVolume !== null ? ` (provider volume ${formatMoney(providerVolume)})` : ""}${transactions?.hasCoreCounts ? ` with ${transactions.total.toLocaleString("en-US")} counted buys/sells across returned pools` : ""}.`
          : "No usable 24h volume or buy/sell counts were returned.",
      source: providerLabel,
      observed:
        volumeValue === null && !transactions?.hasCoreCounts
          ? "Volume and transaction counts unavailable"
          : [
              providerVolume !== null ? `provider volume ${formatMoney(providerVolume)}` : null,
              returnedPoolVolume !== null ? `returned-pool volume ${formatMoney(returnedPoolVolume)}` : null,
              transactions?.hasCoreCounts ? `${transactions.total} buys+sells` : null,
            ]
              .filter(Boolean)
              .join(" · "),
      expected: "24h volume and/or buy-sell counts for returned pools",
      observedAt: collectedAt,
      collectedAt,
      evidence: {
        providerVolume24hUsd: providerVolume,
        returnedPoolVolume24hUsd: returnedPoolVolume,
        transactions,
      },
      missingFields: volumeValue !== null || transactions?.hasCoreCounts ? [] : ["trading_volume_or_transaction_counts"],
      limitation: "Activity covers returned pools/provider aggregates for the snapshot window, not every venue or wallet.",
    }),
  );

  const totalTrades = transactions?.total ?? null;
  const buySharePct =
    transactions && totalTrades ? (transactions.buys / totalTrades) * 100 : null;
  const enoughTrades = totalTrades !== null && totalTrades >= thresholds.activity.imbalance.minTrades;
  const imbalanceClassification = !enoughTrades
    ? CLASSIFICATION.NOT_ENOUGH_DATA
    : buySharePct >= thresholds.activity.imbalance.highBuySharePct ||
        buySharePct <= thresholds.activity.imbalance.lowBuySharePct
      ? CLASSIFICATION.WARNING
      : CLASSIFICATION.VERIFIED;

  findings.push(
    makeFinding({
      id: "activity.buy_sell_balance",
      module: "activity",
      name: "Buy/sell balance in returned pools",
      classification: imbalanceClassification,
      summary: !enoughTrades
        ? `Buy/sell counts were ${totalTrades === null ? "unavailable" : `only ${totalTrades}`}; at least ${thresholds.activity.imbalance.minTrades} counted trades are required for a balance check.`
        : imbalanceClassification === CLASSIFICATION.WARNING
          ? `Returned pools show a one-sided ${formatPct(buySharePct)} buy share (${transactions.buys.toLocaleString("en-US")} buys vs ${transactions.sells.toLocaleString("en-US")} sells). This describes flow imbalance only.`
          : `Returned pools show a buy share of ${formatPct(buySharePct)} (${transactions.buys.toLocaleString("en-US")} buys vs ${transactions.sells.toLocaleString("en-US")} sells).`,
      source: providerLabel,
      observed: transactions
        ? `${transactions.buys} buys · ${transactions.sells} sells · buy share ${formatPct(buySharePct)}`
        : "Buy/sell counts unavailable",
      expected: `At least ${thresholds.activity.imbalance.minTrades} trades; buy share between ${thresholds.activity.imbalance.lowBuySharePct}% and ${thresholds.activity.imbalance.highBuySharePct}%`,
      observedAt: collectedAt,
      collectedAt,
      evidence: { transactions, buySharePct, sellSharePct: buySharePct === null ? null : 100 - buySharePct },
      missingFields: enoughTrades ? [] : ["sufficient_buy_sell_counts"],
      limitation:
        "Strong buying or selling can occur in normal trending markets. Imbalance alone is not evidence of manipulation or fraud.",
    }),
  );

  const volumeConcentration = concentration(
    poolVolumeRows.map(({ pool, volumeUsd }) => ({
      key: pool.address || pool.name,
      label: pool.name || pool.address,
      dex: pool.dex?.name || pool.dex?.id || null,
      value: volumeUsd,
    })),
  );
  const volumeClassification =
    poolVolumeRows.length < thresholds.activity.minPoolsForConcentration
      ? CLASSIFICATION.NOT_ENOUGH_DATA
      : volumeConcentration.topSharePct >= thresholds.activity.concentrationAttentionTopSharePct
        ? CLASSIFICATION.ATTENTION_REQUIRED
        : volumeConcentration.topSharePct >= thresholds.activity.concentrationWarningTopSharePct
          ? CLASSIFICATION.WARNING
          : CLASSIFICATION.VERIFIED;

  findings.push(
    makeFinding({
      id: "activity.volume_concentration",
      module: "activity",
      name: "Volume concentration across returned pools",
      classification: volumeClassification,
      summary:
        poolVolumeRows.length < thresholds.activity.minPoolsForConcentration
          ? "Fewer than two returned pools had 24h volume, so concentration could not be assessed."
          : `Largest returned pool carries ${formatPct(volumeConcentration.topSharePct)} of returned-pool 24h volume.`,
      source: providerLabel,
      observed:
        poolVolumeRows.length < thresholds.activity.minPoolsForConcentration
          ? `${poolVolumeRows.length} pool${poolVolumeRows.length === 1 ? "" : "s"} with volume`
          : `top ${formatPct(volumeConcentration.topSharePct)} · HHI ${volumeConcentration.hhi?.toFixed(3)}`,
      expected: `Top returned pool below ${thresholds.activity.concentrationWarningTopSharePct}% (verified) or ${thresholds.activity.concentrationAttentionTopSharePct}% (warning)`,
      observedAt: collectedAt,
      collectedAt,
      evidence: { volumeConcentration },
      missingFields: poolVolumeRows.length < thresholds.activity.minPoolsForConcentration ? ["multi_pool_volume_distribution"] : [],
      limitation: "Concentration is calculated over returned pools only; missing venues are not assumed to be zero-activity venues.",
    }),
  );

  const hasBreadth = transactions
    ? transactions.uniqueTradersMaxPerPool !== null || transactions.buyers > 0 || transactions.sellers > 0
    : false;
  findings.push(
    makeFinding({
      id: "activity.trader_breadth_reported",
      module: "activity",
      name: "Trader-breadth fields returned",
      classification: hasBreadth ? CLASSIFICATION.VERIFIED : CLASSIFICATION.NOT_ENOUGH_DATA,
      summary: hasBreadth
        ? `Provider returned breadth fields (maximum per-pool unique traders: ${transactions.uniqueTradersMaxPerPool ?? "unknown"}).`
        : "Provider did not return usable unique-trader/buyer/seller breadth fields for returned pools.",
      source: providerLabel,
      observed: transactions
        ? `uniqueTradersMaxPerPool=${transactions.uniqueTradersMaxPerPool ?? "unknown"} · buyers=${transactions.buyers} · sellers=${transactions.sellers}`
        : "Transaction breadth unavailable",
      expected: "Unique trader or buyer/seller breadth fields where available",
      observedAt: collectedAt,
      collectedAt,
      evidence: { transactions },
      missingFields: hasBreadth ? [] : ["trader_breadth_fields"],
      limitation:
        "Unique traders are not deduplicated across pools in provider aggregates, so MarketProof reports the maximum per-pool value rather than summing it.",
    }),
  );

  const bucketSeconds = candleBucketSeconds(timeframe);
  const sortedCandles = [...candles]
    .filter((candle) => num(candle.timestamp) !== null && num(candle.volumeUsd) !== null)
    .sort((a, b) => a.timestamp - b.timestamp);
  const completedCandles = sortedCandles.filter(
    (candle) => num(candle.timestamp) + bucketSeconds <= nowMs / 1000,
  );
  const baselineSource = completedCandles.length >= thresholds.activity.baseline.minCandles ? completedCandles : sortedCandles;
  const lastCandle = baselineSource[baselineSource.length - 1] || null;
  const baselineVolumes = baselineSource.slice(0, -1).map((candle) => num(candle.volumeUsd));
  const latestVolume = lastCandle ? num(lastCandle.volumeUsd) : null;
  const outlier =
    latestVolume === null
      ? null
      : robustOutlier(latestVolume, baselineVolumes, thresholds.activity.baseline.robustZThreshold);
  const enoughBaseline =
    latestVolume !== null &&
    baselineSource.length >= thresholds.activity.baseline.minCandles &&
    baselineVolumes.length >= thresholds.activity.baseline.minCandles - 1;
  const recent3 = baselineSource.slice(-3).map((candle) => num(candle.volumeUsd)).filter((v) => v !== null);
  const recent3Average = recent3.length ? recent3.reduce((sum, v) => sum + v, 0) / recent3.length : null;
  const recent3Multiple =
    recent3Average !== null && outlier?.median ? recent3Average / outlier.median : null;

  findings.push(
    makeFinding({
      id: "activity.unusual_volume_baseline",
      module: "activity",
      name: "Latest completed candle volume vs preceding baseline",
      classification: !enoughBaseline
        ? CLASSIFICATION.NOT_ENOUGH_DATA
        : outlier?.isOutlier
          ? CLASSIFICATION.WARNING
          : CLASSIFICATION.VERIFIED,
      summary: !enoughBaseline
        ? `Only ${baselineSource.length} usable candle volumes were available; at least ${thresholds.activity.baseline.minCandles} are required for a baseline comparison.`
        : outlier?.isOutlier
          ? `Latest completed candle volume ${formatMoney(latestVolume)} is a robust outlier versus preceding candles in the returned primary-pool series.`
          : `Latest completed candle volume ${formatMoney(latestVolume)} is within the robust baseline band for the returned primary-pool series.`,
      source: ohlcvProviderLabel,
      observed: enoughBaseline
        ? `latest ${formatMoney(latestVolume)} · baseline median ${formatMoney(outlier.median)} · robust z ${outlier.z === null ? "undefined (zero MAD)" : outlier.z.toFixed(2)}`
        : `${baselineSource.length} usable candle volumes`,
      expected: `Robust |z| < ${thresholds.activity.baseline.robustZThreshold} versus preceding completed candle volumes`,
      observedAt: lastCandle ? isoAt(num(lastCandle.timestamp) + bucketSeconds) : collectedAt,
      collectedAt,
      evidence: {
        timeframe,
        candleCount: baselineSource.length,
        completedCandleCount: completedCandles.length,
        latestCandleTimestamp: lastCandle ? num(lastCandle.timestamp) : null,
        latestCompletedVolumeUsd: latestVolume,
        baselineMedianVolumeUsd: outlier?.median ?? null,
        baselineMadUsd: outlier?.mad ?? null,
        robustZ: outlier?.z ?? null,
        isOutlier: outlier?.isOutlier ?? null,
        recent3AverageVolumeUsd: recent3Average,
        recent3MultipleOfBaselineMedian: recent3Multiple,
      },
      missingFields: enoughBaseline ? [] : ["sufficient_candle_volume_baseline"],
      limitation:
        "The baseline is only the returned primary-pool candle series. Unusual volume has many benign explanations and is not labelled manipulation or fraud.",
    }),
  );

  const holders = num(infoToken?.holdersCount);
  findings.push(
    makeFinding({
      id: "activity.holder_count_returned",
      module: "activity",
      name: "Holder count returned by token-info provider",
      classification: holders !== null ? CLASSIFICATION.VERIFIED : CLASSIFICATION.NOT_ENOUGH_DATA,
      summary:
        holders !== null
          ? `Token-info provider returned ${holders.toLocaleString("en-US")} holders. No universal holder-count pass/fail threshold is applied.`
          : "Token-info provider did not return a holder count.",
      source: "Onchain token-info provider",
      observed: holders !== null ? `${holders.toLocaleString("en-US")} holders` : "Holder count unavailable",
      expected: "Holder count reported where available; absence is a completeness gap only",
      observedAt: collectedAt,
      collectedAt,
      evidence: { holders },
      missingFields: holders !== null ? [] : ["holder_count"],
    }),
  );

  return summarizedModule({
    key: "activity",
    label: "Trading activity",
    findings,
    summary:
      findings.find((finding) => finding.id === "activity.unusual_volume_baseline")?.summary ||
      findings.find((finding) => finding.id === "activity.buy_sell_balance")?.summary,
    limitations: [
      "Activity is aggregated from returned pools/provider totals and may not cover every venue.",
      "Unique traders are not deduplicated across pools; MarketProof does not sum per-pool unique counts.",
      "Unusual volume or one-sided flow is described relative to returned baselines only and is not labelled manipulation or fraud.",
    ],
    metrics: {
      providerVolume24hUsd: providerVolume,
      returnedPoolVolume24hUsd: returnedPoolVolume,
      transactions,
      buySharePct,
      volumeConcentration,
      candleBaseline: {
        timeframe,
        candleCount: baselineSource.length,
        completedCandleCount: completedCandles.length,
        latestCompletedVolumeUsd: latestVolume,
        robustZ: outlier?.z ?? null,
        isOutlier: outlier?.isOutlier ?? null,
        recent3AverageVolumeUsd: recent3Average,
        recent3MultipleOfBaselineMedian: recent3Multiple,
      },
      holders,
    },
  });
}
