import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { env } from "../config/env.js";
import { askReportAgent, buildEvidencePacket, buildFallbackAnswer, parseModelAnswer } from "./agent.service.js";

function makeReport() {
  return {
    id: "wif",
    symbol: "WIF",
    name: "dogwifhat",
    mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
    decimals: 6,
    priceUSD: 1.25,
    liquidityUSD: 100,
    volume24hUSD: 5000,
    generatedAt: "2026-12-12T01:00:00.000Z",
    updatedMinsAgo: 2,
    confidence: "Medium",
    verificationStatus: "warning",
    verificationStatusLabel: "Warning",
    verdict: "Verified with warnings",
    summary: "WIF snapshot with a dispersion warning.",
    provider: { onchain: "Test provider", market: "test", stale: false, partial: true, keyless: true },
    verification: {
      overallStatus: "warning",
      overallStatusLabel: "Warning",
      collectedAt: "2026-12-12T01:00:00.000Z",
      limitations: ["Returned pools share one upstream snapshot."],
      thresholds: {
        price: { freshMaxMinutes: 15, staleMaxMinutes: 60, spreadVerifiedMaxPct: 1, spreadAttentionMaxPct: 3 },
      },
      modules: {
        identity: {
          key: "identity",
          label: "Token identity",
          status: "verified",
          summary: "Mint account verified.",
          counts: { verified: 1, attention_required: 0, warning: 0, not_enough_data: 0, not_checked: 0 },
          missingFields: [],
          metrics: {
            blockchainFacts: {
              tokenProgram: "spl-token",
              decimals: 6,
              supplyUi: 1000,
              mintAuthority: null,
              freezeAuthority: null,
              slot: 42,
            },
          },
        },
        price: {
          key: "price",
          label: "Price integrity",
          status: "warning",
          summary: "Returned pool prices span 2.00% around their median.",
          counts: { verified: 0, attention_required: 0, warning: 1, not_enough_data: 0, not_checked: 0 },
          missingFields: [],
          metrics: { poolSpread: { spreadPct: 2, median: 1.25 } },
        },
        liquidity: {
          key: "liquidity",
          label: "Liquidity integrity",
          status: "not_enough_data",
          summary: "No returned pool included a usable reserve value.",
          counts: { verified: 0, attention_required: 0, warning: 0, not_enough_data: 1, not_checked: 0 },
          missingFields: ["pool_reserve_usd"],
          metrics: {},
        },
      },
      findings: [
        {
          id: "identity.mint_exists",
          module: "identity",
          name: "Mint account exists as an SPL mint",
          classification: "verified",
          classificationLabel: "Verified",
          summary: "SPL mint account verified from Solana RPC.",
          source: "Solana RPC",
          observed: "spl-token mint · 6 decimals",
          expected: "Existing SPL mint",
          observedAt: "2026-12-12T01:00:00.000Z",
          limitation: null,
        },
        {
          id: "price.cross_pool_dispersion",
          module: "price",
          name: "Cross-pool price dispersion",
          classification: "warning",
          classificationLabel: "Warning",
          summary: "Returned pool prices span 2.00% around their median.",
          source: "Test provider",
          observed: "2.00% spread · median 1.25",
          expected: "Spread within 1%",
          observedAt: "2026-12-12T00:58:00.000Z",
          limitation: "Pools share one upstream snapshot.",
        },
        {
          id: "activity.holder_count_returned",
          module: "activity",
          name: "Holder count returned",
          classification: "not_enough_data",
          classificationLabel: "Not enough data",
          summary: "Token-info provider did not return a holder count.",
          source: "Test info",
          observed: "Holder count unavailable",
          expected: "Holder count where available",
          observedAt: "2026-12-12T01:00:00.000Z",
          limitation: null,
        },
      ],
      completeness: {
        totalFindings: 3,
        completed: 2,
        failed: 0,
        verified: 1,
        warnings: 1,
        attentionRequired: 0,
        notEnoughData: 1,
        notChecked: 0,
        couldNotPerform: 1,
        coveragePct: 67,
        missingFields: ["holder_count"],
        sourcesUsed: [{ name: "Test provider", kind: "market_aggregator", status: "available", collectedAt: "2026-12-12T01:00:00.000Z" }],
        providerErrors: [],
      },
    },
    completeness: null,
  };
}

describe("evidence agent fallback", () => {
  test("explains price dispersion using only packet evidence and labels hypotheses", () => {
    const answer = buildFallbackAnswer(makeReport(), { question: "Why do pool prices differ?" });
    assert.equal(answer.mode, "deterministic-evidence-summary");
    assert.ok(answer.citedFindingIds.includes("price.cross_pool_dispersion"));
    assert.ok(answer.observations.some((line) => line.includes("2.00%")));
    assert.ok(answer.possibleExplanations.some((line) => line.includes("not measured")));
    assert.ok(answer.facts.some((line) => line.includes("supply 1000") || line.includes("UI supply 1000")));
    assert.ok(answer.uncertainty.some((line) => line.includes("holder_count")));
    assert.ok(answer.suggestedChecks.length > 0);
  });

  test("missing-data questions surface completeness instead of inventing values", () => {
    const answer = buildFallbackAnswer(makeReport(), { question: "What information is missing?" });
    assert.ok(answer.missingInformation.includes("holder_count"));
    assert.ok(answer.observations.some((line) => line.includes("Holder count unavailable")));
    assert.doesNotMatch(answer.answer, /holders:\s*\d|holder count is \d/i);
  });

  test("askReportAgent falls back deterministically when no LLM is configured", async () => {
    const answer = await askReportAgent(makeReport(), { question: "Explain this report simply" });
    assert.equal(answer.mode, "deterministic-evidence-summary");
    assert.equal(answer.fallbackReason, "llm_not_configured");
  });

  test("LLM transport failures return an evidence-grounded fallback", async () => {
    const originalFetch = globalThis.fetch;
    const originalLlm = { ...env.llm };
    globalThis.fetch = async () => {
      throw new Error("simulated provider outage");
    };
    Object.assign(env.llm, {
      enabled: true,
      apiKey: "test-placeholder",
      baseUrl: "https://llm.invalid/v1",
    });

    try {
      const answer = await askReportAgent(makeReport(), { question: "Explain the price finding" });
      assert.equal(answer.mode, "deterministic-evidence-summary");
      assert.equal(answer.fallbackReason, "llm_unavailable");
      assert.ok(answer.citedFindingIds.includes("price.cross_pool_dispersion"));
    } finally {
      globalThis.fetch = originalFetch;
      Object.assign(env.llm, originalLlm);
    }
  });
});

describe("model output grounding", () => {
  test("accepts grounded JSON and filters invalid citations", () => {
    const packet = buildEvidencePacket(makeReport());
    const parsed = parseModelAnswer(
      JSON.stringify({
        answer: "Pool prices span 2.00% around a 1.25 median.",
        facts: ["Snapshot priceUSD is 1.25."],
        observations: ["Returned pool prices span 2.00% around their median."],
        possibleExplanations: ["Possible explanation: timing differences were not measured."],
        uncertainty: ["Holder count is missing."],
        suggestedChecks: ["Re-run the investigation."],
        citedFindingIds: ["price.cross_pool_dispersion", "invented.finding"],
      }),
      packet,
    );
    assert.ok(parsed);
    assert.deepEqual(parsed.citedFindingIds, ["price.cross_pool_dispersion"]);
  });

  test("rejects invented whole-number percentages", () => {
    const packet = buildEvidencePacket(makeReport());
    const parsed = parseModelAnswer(
      JSON.stringify({
        answer: "Liquidity fell 37% in this snapshot.",
        facts: ["Liquidity fell 37%."],
        observations: [],
        possibleExplanations: [],
        uncertainty: [],
        suggestedChecks: [],
        citedFindingIds: ["price.cross_pool_dispersion"],
      }),
      packet,
    );
    assert.equal(parsed, null);
  });

  test("rejects ungrounded numeric claims", () => {
    const packet = buildEvidencePacket(makeReport());
    const parsed = parseModelAnswer(
      JSON.stringify({
        answer: "The price is 999.99 and liquidity is 123456.",
        facts: ["Price is 999.99."],
        observations: ["Liquidity is 123456."],
        possibleExplanations: [],
        uncertainty: [],
        suggestedChecks: [],
        citedFindingIds: ["price.cross_pool_dispersion"],
      }),
      packet,
    );
    assert.equal(parsed, null);
  });
});
