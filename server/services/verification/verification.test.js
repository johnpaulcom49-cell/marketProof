import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { resolveThresholds } from "./thresholds.js";
import { analyzeIdentity } from "./identity.js";
import { analyzePrice } from "./price.js";
import { analyzeLiquidity } from "./liquidity.js";
import { analyzeActivity } from "./activity.js";
import { runVerification } from "./engine.js";
import { buildQuote, buildReport } from "../report.service.js";
import { alertsFromInvestigations } from "../investigation.service.js";

const NOW = Date.parse("2026-12-12T00:00:00.000Z");
const COLLECTED_AT = new Date(NOW).toISOString();
const MINT = "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm";
const thresholds = resolveThresholds();
const minutesAgo = (minutes) => NOW / 1000 - minutes * 60;

function makeSolana(overrides = {}) {
  return {
    exists: true,
    isMint: true,
    tokenProgram: "spl-token",
    ownerProgram: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
    decimals: 6,
    supplyUi: 1000,
    supplyRaw: "1000000000",
    mintAuthority: null,
    freezeAuthority: null,
    slot: 123,
    fetchedAt: COLLECTED_AT,
    verifiedSupply: { amount: "1000000000", decimals: 6, uiAmount: 1000 },
    latencyMs: 10,
    ...overrides,
  };
}

function makeMarketToken(overrides = {}) {
  return {
    address: MINT,
    name: "dogwifhat",
    symbol: "WIF",
    decimals: 6,
    normalizedTotalSupply: 1000,
    totalSupply: 1000000000,
    priceUsd: 1.01,
    reserveUsd: 1000000,
    volume24hUsd: 50000,
    marketCapUsd: 1010000,
    priceChange24hPct: 1.5,
    lastTradeTimestamp: minutesAgo(2),
    ...overrides,
  };
}

function makePool(overrides = {}) {
  return {
    address: "Pool1111111111111111111111111111111111111",
    name: "WIF / SOL",
    dex: { id: "raydium", name: "Raydium" },
    baseTokenAddress: MINT,
    quoteTokenAddress: "So11111111111111111111111111111111111111112",
    baseTokenPriceUsd: 1,
    quoteTokenPriceUsd: 100,
    reserveUsd: 700000,
    volume24hUsd: 30000,
    lastTradeTimestamp: minutesAgo(2),
    transactions24h: { buys: 300, sells: 40, buyers: 100, sellers: 30, uniqueTraders: 120, total: 340 },
    ...overrides,
  };
}

function makeCandles({ closes, volumes, endOffsetHours = 1 } = {}) {
  const closeValues = closes || Array.from({ length: 24 }, () => 1);
  const volumeValues = volumes || Array.from({ length: 24 }, () => 1000);
  return closeValues.map((close, index) => {
    const timestamp = NOW / 1000 - (closeValues.length - index + endOffsetHours - 1) * 3600;
    return {
      timestamp,
      time: new Date(timestamp * 1000).toISOString(),
      open: close,
      high: close,
      low: close,
      close,
      volumeUsd: volumeValues[index] ?? 1000,
    };
  });
}

const identityInput = {
  identity: { id: "wif", symbol: "WIF", name: "dogwifhat", mint: MINT, canonical: true },
  thresholds,
  collectedAt: COLLECTED_AT,
};

describe("identity verification", () => {
  test("separates Solana blockchain facts from external metadata", () => {
    const result = analyzeIdentity({
      ...identityInput,
      solana: makeSolana(),
      marketToken: makeMarketToken(),
      infoToken: { symbol: "WIF", name: "dogwifhat", decimals: 6, mintAuthority: null, freezeAuthority: null, isHoneypot: false, verified: true, holdersCount: 5000 },
      marketProviderLabel: "Test market",
      infoProviderLabel: "Test info",
    });

    assert.equal(result.metrics.blockchainFacts.decimals, 6);
    assert.equal(result.metrics.blockchainFacts.supplyRaw, "1000000000");
    assert.equal(result.metrics.externalMetadata.market.symbol, "WIF");
    const mintFinding = result.findings.find((finding) => finding.id === "identity.mint_exists");
    assert.equal(mintFinding.classification, "verified");
    assert.equal(
      result.findings.find((finding) => finding.id === "identity.supply_consistency").classification,
      "verified",
    );
    assert.equal(mintFinding.evidence.blockchainFact.isMint, true);
    assert.ok(result.limitations.some((line) => line.includes("not fields stored in an SPL mint")));
  });

  test("missing Solana RPC result is not_checked, not a token failure", () => {
    const result = analyzeIdentity({
      ...identityInput,
      solana: null,
      marketToken: makeMarketToken(),
      infoToken: null,
      errors: { solana: { code: "upstream_unreachable", message: "RPC unavailable" } },
    });
    const mintFinding = result.findings.find((finding) => finding.id === "identity.mint_exists");
    assert.equal(mintFinding.classification, "not_checked");
    assert.equal(mintFinding.status, "warn");
    assert.equal(result.counts.attention_required, 0);
  });

  test("external decimals mismatch is attention_required", () => {
    const result = analyzeIdentity({
      ...identityInput,
      solana: makeSolana(),
      marketToken: makeMarketToken({ decimals: 9 }),
      infoToken: { symbol: "WIF", name: "dogwifhat", decimals: 6 },
    });
    const finding = result.findings.find((entry) => entry.id === "identity.decimals_consistency");
    assert.equal(finding.classification, "attention_required");
    assert.match(finding.observed, /Test|Solana|onchain market|6/);
  });
});

describe("price integrity", () => {
  test("calculates cross-pool dispersion from actual returned pool prices", () => {
    const pools = [
      makePool({ address: "PoolA", baseTokenPriceUsd: 1, reserveUsd: 500000 }),
      makePool({ address: "PoolB", baseTokenPriceUsd: 1.01, reserveUsd: 300000 }),
      makePool({ address: "PoolC", baseTokenPriceUsd: 1.2, reserveUsd: 200000 }),
    ];
    const result = analyzePrice({
      mint: MINT,
      marketToken: makeMarketToken(),
      pools,
      candles: [],
      providerLabel: "Test provider",
      thresholds,
      collectedAt: COLLECTED_AT,
      nowMs: NOW,
    });

    assert.ok(Math.abs(result.metrics.poolSpread.spreadPct - 19.801980198019802) < 1e-9);
    const finding = result.findings.find((entry) => entry.id === "price.cross_pool_dispersion");
    assert.equal(finding.classification, "attention_required");
    assert.equal(finding.evidence.sameUpstream, true);
    assert.match(finding.limitation, /not independent verification/);
    assert.equal(result.metrics.observations.every((observation) => observation.independent === false), true);
  });

  test("missing timestamps are not_checked rather than stale", () => {
    const result = analyzePrice({
      mint: MINT,
      marketToken: makeMarketToken({ lastTradeTimestamp: null }),
      pools: [makePool({ lastTradeTimestamp: null })],
      candles: [],
      providerLabel: "Test provider",
      thresholds,
      collectedAt: COLLECTED_AT,
      nowMs: NOW,
    });
    const finding = result.findings.find((entry) => entry.id === "price.freshness");
    assert.equal(finding.classification, "not_checked");
    assert.deepEqual(finding.missingFields, ["price_observation_timestamps"]);
  });

  test("stale newest observation is classified by workspace bands", () => {
    const result = analyzePrice({
      mint: MINT,
      marketToken: makeMarketToken({ lastTradeTimestamp: minutesAgo(120) }),
      pools: [makePool({ lastTradeTimestamp: minutesAgo(120) })],
      candles: [],
      providerLabel: "Test provider",
      thresholds,
      collectedAt: COLLECTED_AT,
      nowMs: NOW,
    });
    assert.equal(result.findings.find((entry) => entry.id === "price.freshness").classification, "attention_required");
  });
});

describe("liquidity integrity", () => {
  test("uses returned-reserve concentration, not a universal dollar threshold", () => {
    const smallEven = analyzeLiquidity({
      pools: [
        makePool({ address: "PoolA", reserveUsd: 40 }),
        makePool({ address: "PoolB", reserveUsd: 30 }),
        makePool({ address: "PoolC", reserveUsd: 30 }),
      ],
      marketToken: makeMarketToken({ reserveUsd: 100 }),
      thresholds,
      collectedAt: COLLECTED_AT,
      nowMs: NOW,
    });
    assert.equal(smallEven.metrics.totalReturnedReserveUsd, 100);
    assert.equal(
      smallEven.findings.find((finding) => finding.id === "liquidity.distribution").classification,
      "verified",
    );

    const concentrated = analyzeLiquidity({
      pools: [
        makePool({ address: "PoolA", reserveUsd: 950000 }),
        makePool({ address: "PoolB", reserveUsd: 50000 }),
      ],
      marketToken: makeMarketToken({ reserveUsd: 1000000 }),
      thresholds,
      collectedAt: COLLECTED_AT,
      nowMs: NOW,
    });
    assert.equal(
      concentrated.findings.find((finding) => finding.id === "liquidity.distribution").classification,
      "attention_required",
    );
    assert.match(concentrated.summary, /95\.0%/);
  });

  test("missing reserves are not_enough_data", () => {
    const result = analyzeLiquidity({
      pools: [makePool({ reserveUsd: null })],
      marketToken: makeMarketToken({ reserveUsd: null }),
      thresholds,
      collectedAt: COLLECTED_AT,
      nowMs: NOW,
    });
    assert.equal(
      result.findings.find((finding) => finding.id === "liquidity.observations_available").classification,
      "not_enough_data",
    );
  });
});

describe("trading activity", () => {
  test("one-sided flow is a warning description, not a manipulation label", () => {
    const result = analyzeActivity({
      pools: [
        makePool({
          transactions24h: { buys: 900, sells: 100, buyers: 500, sellers: 80, uniqueTraders: 550, total: 1000 },
        }),
      ],
      candles: [],
      marketToken: makeMarketToken(),
      thresholds,
      collectedAt: COLLECTED_AT,
      nowMs: NOW,
    });
    const finding = result.findings.find((entry) => entry.id === "activity.buy_sell_balance");
    assert.equal(finding.classification, "warning");
    assert.match(finding.summary, /describes flow imbalance only/);
    assert.doesNotMatch(finding.summary, /manipulation|fraud/i);
  });

  test("latest completed candle volume is compared with a robust baseline", () => {
    const volumes = Array.from({ length: 24 }, () => 1000);
    volumes[volumes.length - 1] = 100000;
    const result = analyzeActivity({
      pools: [],
      candles: makeCandles({ volumes }),
      marketToken: makeMarketToken(),
      thresholds,
      collectedAt: COLLECTED_AT,
      nowMs: NOW,
    });
    const finding = result.findings.find((entry) => entry.id === "activity.unusual_volume_baseline");
    assert.equal(finding.classification, "warning");
    assert.equal(finding.evidence.isOutlier, true);
    assert.doesNotMatch(finding.summary, /manipulation|fraud/i);
  });

  test("insufficient candle history is not_enough_data", () => {
    const result = analyzeActivity({
      pools: [],
      candles: makeCandles({ closes: [1, 1.1], volumes: [100, 200] }),
      marketToken: makeMarketToken(),
      thresholds,
      collectedAt: COLLECTED_AT,
      nowMs: NOW,
    });
    assert.equal(
      result.findings.find((finding) => finding.id === "activity.unusual_volume_baseline").classification,
      "not_enough_data",
    );
  });
});

describe("completeness and report integration", () => {
  test("runVerification distinguishes completed, failed and could-not-perform", () => {
    const verification = runVerification({
      identity: identityInput.identity,
      market: {
        token: makeMarketToken({ lastTradeTimestamp: null, priceUsd: 1 }),
        pools: [makePool({ lastTradeTimestamp: null, reserveUsd: null, transactions24h: null })],
        provider: "test",
        providerLabel: "Test provider",
        keyless: true,
        cachedAt: COLLECTED_AT,
      },
      info: null,
      solana: null,
      ohlcv: null,
      errors: { solana: { code: "unreachable", message: "RPC unavailable" }, info: { code: "not_found", message: "No info" } },
      collectedAt: COLLECTED_AT,
      nowMs: NOW,
    });

    assert.equal(verification.completeness.failed, verification.completeness.attentionRequired);
    assert.ok(verification.completeness.couldNotPerform > 0);
    assert.equal(
      verification.findings.find((finding) => finding.id === "identity.mint_exists").classification,
      "not_checked",
    );
    assert.ok(verification.completeness.sourcesUsed.some((source) => source.key === "solana_rpc"));
    assert.ok(verification.completeness.missingFields.includes("solana_mint_account"));
  });

  test("buildReport exposes verification while preserving legacy checks", () => {
    const candles = makeCandles({
      closes: Array.from({ length: 24 }, (_, index) => 1 + index * 0.001),
      volumes: Array.from({ length: 24 }, () => 1200),
    });
    const report = buildReport({
      identity: identityInput.identity,
      market: {
        token: makeMarketToken(),
        pools: [
          makePool({ address: "PoolA", baseTokenPriceUsd: 1, reserveUsd: 500000, volume24hUsd: 30000 }),
          makePool({ address: "PoolB", baseTokenPriceUsd: 1.005, reserveUsd: 300000, volume24hUsd: 15000 }),
          makePool({ address: "PoolC", baseTokenPriceUsd: 1.01, reserveUsd: 200000, volume24hUsd: 5000 }),
        ],
        provider: "test",
        providerLabel: "Test provider",
        keyless: true,
        cachedAt: COLLECTED_AT,
      },
      info: {
        token: {
          symbol: "WIF",
          name: "dogwifhat",
          decimals: 6,
          holdersCount: 5000,
          isHoneypot: false,
          verified: true,
          mintAuthority: null,
          freezeAuthority: null,
        },
        provider: "test",
        providerLabel: "Test info",
        cachedAt: COLLECTED_AT,
      },
      solana: makeSolana(),
      ohlcv: { candles, provider: "test", providerLabel: "Test OHLCV", cachedAt: COLLECTED_AT },
      errors: {},
      preferences: { stalePriceAlertMins: 15, spreadAlertPct: 1 },
      query: "WIF",
      nowMs: NOW,
    });

    assert.equal(report.verification.version, "1.0.0");
    assert.equal(report.scoreSemantics, "finding_balance_compatibility_not_trust_score");
    assert.ok(report.checks.every((check) => check.classification && check.classificationLabel));
    assert.ok(report.checks.some((check) => check.id === "price.cross_pool_dispersion"));
    assert.ok(report.sources.every((source) => source.independent === false));
    assert.ok(Array.isArray(report.completeness.missingFields));
    assert.ok(report.verification.findings.length >= 15);
  });

  test("missing holder data does not become a holder-quality failure", () => {
    const quote = buildQuote({
      identity: identityInput.identity,
      market: {
        token: makeMarketToken(),
        pools: [makePool()],
        provider: "test",
        providerLabel: "Test provider",
        keyless: true,
        cachedAt: COLLECTED_AT,
      },
      solana: makeSolana(),
      nowMs: NOW,
    });
    assert.equal(quote.holders, null);
    assert.equal(quote.verificationSummary.completeness.notEnoughData > 0, true);
  });

  test("alerts ignore missing-data findings and use documented bands", () => {
    const report = buildReport({
      identity: identityInput.identity,
      market: {
        token: makeMarketToken({ lastTradeTimestamp: null }),
        pools: [makePool({ lastTradeTimestamp: null, reserveUsd: 40 }), makePool({ address: "PoolB", reserveUsd: 30, lastTradeTimestamp: null })],
        provider: "test",
        providerLabel: "Test provider",
        cachedAt: COLLECTED_AT,
      },
      info: null,
      solana: makeSolana(),
      ohlcv: null,
      errors: {},
      query: "WIF",
      nowMs: NOW,
    });
    const alerts = alertsFromInvestigations(
      [{ tokenId: report.id, snapshot: report, createdAt: COLLECTED_AT }],
      { stalePriceAlertMins: 15, spreadAlertPct: 1 },
    );
    assert.equal(alerts.some((alert) => alert.id.endsWith("-freshness")), false);
    assert.equal(alerts.some((alert) => alert.detail.includes("$1.0M")), false);
  });
});
