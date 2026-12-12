import { CLASSIFICATION } from "./thresholds.js";
import { ageMinutesAt, concentration, isoAt, num } from "./stats.js";
import { makeFinding, summarizedModule } from "./finding.js";

const formatAge = (minutes) => {
  if (minutes === null || !Number.isFinite(minutes)) return "unknown";
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${Math.round(minutes)}m ago`;
  const hours = minutes / 60;
  if (hours < 24) return `${hours.toFixed(hours < 10 ? 1 : 0)}h ago`;
  return `${(hours / 24).toFixed(1)}d ago`;
};

const formatMoney = (value) => {
  if (value === null || !Number.isFinite(value)) return "unknown";
  if (Math.abs(value) >= 1e9) return `$${(value / 1e9).toFixed(2)}B`;
  if (Math.abs(value) >= 1e6) return `$${(value / 1e6).toFixed(2)}M`;
  if (Math.abs(value) >= 1e3) return `$${(value / 1e3).toFixed(1)}K`;
  return `$${value.toFixed(2)}`;
};

const formatPct = (value, digits = 1) =>
  value === null || !Number.isFinite(value) ? "unknown" : `${value.toFixed(digits)}%`;

export function analyzeLiquidity({
  pools = [],
  marketToken = null,
  providerLabel = "Onchain market provider",
  thresholds,
  collectedAt,
  nowMs = Date.now(),
}) {
  const findings = [];
  const reservePools = pools
    .map((pool) => ({ pool, reserveUsd: num(pool.reserveUsd) }))
    .filter((row) => row.reserveUsd !== null && row.reserveUsd >= 0);
  const concentrationResult = concentration(
    reservePools.map(({ pool, reserveUsd }) => ({
      key: pool.address || pool.name,
      label: pool.name || pool.address,
      dex: pool.dex?.name || pool.dex?.id || null,
      value: reserveUsd,
    })),
  );
  const totalReturnedReserve = concentrationResult.total;
  const providerTotalReserve = num(marketToken?.reserveUsd);
  const coveragePct =
    providerTotalReserve !== null && providerTotalReserve > 0 && totalReturnedReserve !== null
      ? (totalReturnedReserve / providerTotalReserve) * 100
      : null;
  const top = concentrationResult.top;
  const topSharePct = concentrationResult.topSharePct;

  findings.push(
    makeFinding({
      id: "liquidity.observations_available",
      module: "liquidity",
      name: "Returned pool liquidity observations",
      classification: reservePools.length ? CLASSIFICATION.VERIFIED : CLASSIFICATION.NOT_ENOUGH_DATA,
      summary: reservePools.length
        ? `${formatMoney(totalReturnedReserve)} of reserve was returned across ${reservePools.length} pool${reservePools.length === 1 ? "" : "s"}.`
        : "No returned pool included a usable reserve value.",
      source: providerLabel,
      observed: reservePools.length
        ? `${formatMoney(totalReturnedReserve)} across ${reservePools.length} pools`
        : `${pools.length} pools returned without reserve values`,
      expected: "At least one returned pool reserve",
      observedAt: collectedAt,
      collectedAt,
      evidence: {
        returnedPoolCount: pools.length,
        poolsWithReserveCount: reservePools.length,
        totalReturnedReserveUsd: totalReturnedReserve,
        providerTotalReserveUsd: providerTotalReserve,
        returnedCoverageOfProviderTotalPct: coveragePct,
      },
      missingFields: reservePools.length ? [] : ["pool_reserve_usd"],
      limitation:
        providerTotalReserve !== null
          ? "The denominator for share calculations is the sum of returned pools; provider total reserve is reported separately for coverage context."
          : "Shares are calculated from returned pools only.",
    }),
  );

  let distributionClassification = CLASSIFICATION.NOT_ENOUGH_DATA;
  if (reservePools.length >= thresholds.liquidity.minPoolsForDistribution && topSharePct !== null) {
    if (topSharePct >= thresholds.liquidity.concentrationAttentionTopSharePct) {
      distributionClassification = CLASSIFICATION.ATTENTION_REQUIRED;
    } else if (topSharePct >= thresholds.liquidity.concentrationWarningTopSharePct) {
      distributionClassification = CLASSIFICATION.WARNING;
    } else {
      distributionClassification = CLASSIFICATION.VERIFIED;
    }
  }

  findings.push(
    makeFinding({
      id: "liquidity.distribution",
      module: "liquidity",
      name: "Liquidity distribution across returned pools",
      classification: distributionClassification,
      summary:
        reservePools.length < thresholds.liquidity.minPoolsForDistribution
          ? "Fewer than two returned pools had reserve values, so distribution could not be assessed."
          : distributionClassification === CLASSIFICATION.VERIFIED
            ? `Largest returned pool carries ${formatPct(topSharePct)} of returned reserve (HHI ${concentrationResult.hhi?.toFixed(3)}).`
            : distributionClassification === CLASSIFICATION.WARNING
              ? `Largest returned pool carries ${formatPct(topSharePct)} of returned reserve (HHI ${concentrationResult.hhi?.toFixed(3)}), above the descriptive concentration warning band.`
              : `Largest returned pool carries ${formatPct(topSharePct)} of returned reserve (HHI ${concentrationResult.hhi?.toFixed(3)}), above the descriptive concentration attention band.`,
      source: providerLabel,
      observed:
        reservePools.length < thresholds.liquidity.minPoolsForDistribution
          ? `${reservePools.length} pool${reservePools.length === 1 ? "" : "s"} with reserve`
          : `top ${formatPct(topSharePct)} · HHI ${concentrationResult.hhi?.toFixed(3)} · effective pools ${concentrationResult.effectiveCount?.toFixed(2)}`,
      expected: `Top returned pool below ${thresholds.liquidity.concentrationWarningTopSharePct}% (verified) or ${thresholds.liquidity.concentrationAttentionTopSharePct}% (warning)`,
      observedAt: collectedAt,
      collectedAt,
      evidence: {
        topPool: top
          ? { key: top.key, label: top.label, dex: top.dex, reserveUsd: top.value, sharePct: topSharePct }
          : null,
        hhi: concentrationResult.hhi,
        effectivePoolCount: concentrationResult.effectiveCount,
        shares: concentrationResult.shares,
      },
      missingFields: reservePools.length < thresholds.liquidity.minPoolsForDistribution ? ["pool_reserve_distribution"] : [],
      limitation:
        "Returned pools are the provider's market/top-pool set for this snapshot, not a census of every Solana venue. No absolute USD threshold is applied.",
    }),
  );

  const timestampedPools = pools
    .map((pool) => ({
      pool,
      ageMinutes: ageMinutesAt(pool.lastTradeTimestamp, nowMs),
      observedAt: isoAt(pool.lastTradeTimestamp),
      timestamp: num(pool.lastTradeTimestamp),
    }))
    .filter((row) => row.timestamp !== null);
  const newest = timestampedPools.reduce(
    (best, row) => (!best || row.timestamp > best.timestamp ? row : best),
    null,
  );
  const newestAge = newest?.ageMinutes ?? null;
  const currentnessClassification =
    newestAge === null
      ? CLASSIFICATION.NOT_CHECKED
      : newestAge <= thresholds.price.freshMaxMinutes
        ? CLASSIFICATION.VERIFIED
        : newestAge <= thresholds.price.staleMaxMinutes
          ? CLASSIFICATION.WARNING
          : CLASSIFICATION.ATTENTION_REQUIRED;

  findings.push(
    makeFinding({
      id: "liquidity.currentness",
      module: "liquidity",
      name: "Returned pool activity timestamps",
      classification: currentnessClassification,
      summary: !newest
        ? "Returned pools did not include usable last-trade timestamps, so liquidity currentness could not be checked."
        : `Newest returned pool trade timestamp is ${formatAge(newestAge)} old.`,
      source: providerLabel,
      observed: newest
        ? `${newest.pool.name || newest.pool.address || "pool"} · ${formatAge(newestAge)} · ${newest.observedAt}`
        : "No pool timestamps returned",
      expected: `Newest pool timestamp within ${thresholds.price.freshMaxMinutes}m (verified) or ${thresholds.price.staleMaxMinutes}m (warning)`,
      observedAt: newest?.observedAt || collectedAt,
      collectedAt,
      evidence: {
        timestampedPoolCount: timestampedPools.length,
        returnedPoolCount: pools.length,
        newestPool: newest
          ? {
              address: newest.pool.address || null,
              name: newest.pool.name || null,
              observedAt: newest.observedAt,
              ageMinutes: newestAge,
            }
          : null,
      },
      missingFields: newest ? [] : ["pool_last_trade_timestamps"],
      limitation: "A last-trade timestamp shows recent activity in that pool; it is not a live reserve audit.",
    }),
  );

  const byDex = new Map();
  for (const row of reservePools) {
    const dex = row.pool.dex?.name || row.pool.dex?.id || "Unknown DEX";
    byDex.set(dex, (byDex.get(dex) || 0) + row.reserveUsd);
  }
  const dexConcentration = concentration(
    [...byDex.entries()].map(([dex, value]) => ({ key: dex, label: dex, value })),
  );
  const dexClassification =
    byDex.size < 2
      ? CLASSIFICATION.NOT_ENOUGH_DATA
      : dexConcentration.topSharePct >= thresholds.liquidity.concentrationAttentionTopSharePct
        ? CLASSIFICATION.ATTENTION_REQUIRED
        : dexConcentration.topSharePct >= thresholds.liquidity.concentrationWarningTopSharePct
          ? CLASSIFICATION.WARNING
          : CLASSIFICATION.VERIFIED;

  findings.push(
    makeFinding({
      id: "liquidity.dex_concentration",
      module: "liquidity",
      name: "Liquidity concentration by returned DEX",
      classification: dexClassification,
      summary:
        byDex.size < 2
          ? "Fewer than two DEXes were represented in returned reserves, so cross-DEX distribution could not be assessed."
          : `Largest returned DEX carries ${formatPct(dexConcentration.topSharePct)} of returned reserve.`,
      source: providerLabel,
      observed:
        byDex.size < 2
          ? `${byDex.size} DEX represented`
          : `${dexConcentration.top?.label} ${formatPct(dexConcentration.topSharePct)} · HHI ${dexConcentration.hhi?.toFixed(3)}`,
      expected: `Top returned DEX below ${thresholds.liquidity.concentrationWarningTopSharePct}% (verified) or ${thresholds.liquidity.concentrationAttentionTopSharePct}% (warning)`,
      observedAt: collectedAt,
      collectedAt,
      evidence: { byDex: Object.fromEntries(byDex.entries()), dexConcentration },
      missingFields: byDex.size < 2 ? ["multi_dex_reserve_distribution"] : [],
    }),
  );

  return summarizedModule({
    key: "liquidity",
    label: "Liquidity integrity",
    findings,
    summary: findings.find((finding) => finding.id === "liquidity.distribution")?.summary,
    limitations: [
      "Liquidity is reported for returned pools only and may not cover every venue.",
      "Execution slippage was not estimated because executable quote/depth-curve data was not collected.",
      "No universal USD liquidity threshold is applied; concentration is measured from returned reserves.",
    ],
    metrics: {
      returnedPoolCount: pools.length,
      poolsWithReserveCount: reservePools.length,
      totalReturnedReserveUsd: totalReturnedReserve,
      providerTotalReserveUsd: providerTotalReserve,
      returnedCoverageOfProviderTotalPct: coveragePct,
      topPool: top
        ? { address: top.key, label: top.label, dex: top.dex, reserveUsd: top.value, sharePct: topSharePct }
        : null,
      concentration: concentrationResult,
      dexConcentration,
      newestPoolTimestamp: newest
        ? { address: newest.pool.address || null, name: newest.pool.name || null, observedAt: newest.observedAt, ageMinutes: newestAge }
        : null,
      timestampedPoolCount: timestampedPools.length,
    },
  });
}
