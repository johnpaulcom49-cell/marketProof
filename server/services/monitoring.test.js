import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { diffInvestigations, mergeAlerts } from "./monitoring.service.js";

const PREV_AT = "2026-12-12T00:00:00.000Z";
const CUR_AT = "2026-12-12T01:00:00.000Z";

function finding(id, classification, summary = `${id} summary`) {
  return {
    id,
    module: id.split(".")[0],
    name: id,
    classification,
    classificationLabel: classification,
    summary,
    observed: "observed",
    expected: "expected",
    source: "test",
    observedAt: CUR_AT,
  };
}

function makeReport(overrides = {}) {
  const {
    findings = [
      finding("identity.mint_exists", "verified"),
      finding("price.freshness", "verified"),
      finding("price.cross_pool_dispersion", "verified"),
      finding("liquidity.distribution", "verified"),
      finding("activity.buy_sell_balance", "verified"),
    ],
    completeness = {
      completed: 20,
      totalFindings: 20,
      coveragePct: 100,
      couldNotPerform: 0,
      verified: 20,
      warnings: 0,
      attentionRequired: 0,
      notEnoughData: 0,
      notChecked: 0,
      missingFields: [],
    },
    spreadPct = 1,
    buySharePct = 50,
    trades = 500,
    ...rest
  } = overrides;
  const status = rest.verificationStatus || "verified";
  return {
    id: "wif",
    symbol: "WIF",
    name: "dogwifhat",
    mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
    generatedAt: PREV_AT,
    priceUSD: 1,
    liquidityUSD: 100,
    volume24hUSD: 1000,
    updatedMinsAgo: 10,
    ...rest,
    verificationStatus: status,
    verification: {
      overallStatus: status,
      overallStatusLabel: status,
      findings,
      completeness,
      thresholds: {
        price: { freshMaxMinutes: 15, staleMaxMinutes: 60, spreadVerifiedMaxPct: 1, spreadAttentionMaxPct: 3 },
      },
      modules: {
        price: { metrics: { poolSpread: { spreadPct } } },
        activity: { metrics: { buySharePct, transactions: { total: trades } } },
      },
    },
    completeness,
  };
}

const prefs = {
  stalePriceAlertMins: 15,
  spreadAlertPct: 1,
  priceChangeAlertPct: 5,
  liquidityDecreaseAlertPct: 20,
  volumeChangeAlertPct: 100,
};

describe("monitoring diff", () => {
  test("no meaningful change produces no alerts", () => {
    const previous = makeReport();
    const current = makeReport({ generatedAt: CUR_AT, priceUSD: 1.02, liquidityUSD: 95, volume24hUSD: 1100 });
    assert.deepEqual(diffInvestigations(previous, current, { preferences: prefs }), []);
  });

  test("price, liquidity, volume, freshness, dispersion and flow shifts alert with evidence", () => {
    const previous = makeReport();
    const current = makeReport({
      generatedAt: CUR_AT,
      priceUSD: 1.2,
      liquidityUSD: 70,
      volume24hUSD: 2500,
      updatedMinsAgo: 120,
      verificationStatus: "warning",
      spreadPct: 4,
      buySharePct: 85,
      trades: 1000,
      findings: [
        finding("identity.mint_exists", "verified"),
        finding("price.freshness", "warning", "Newest observation is stale"),
        finding("price.cross_pool_dispersion", "warning", "Returned pool prices span 4.00%"),
        finding("liquidity.distribution", "warning"),
        finding("activity.buy_sell_balance", "verified"),
      ],
      completeness: {
        completed: 18,
        totalFindings: 20,
        coveragePct: 90,
        couldNotPerform: 2,
        verified: 15,
        warnings: 1,
        attentionRequired: 0,
        notEnoughData: 1,
        notChecked: 1,
        missingFields: ["holder_count"],
      },
    });

    const alerts = diffInvestigations(previous, current, { preferences: prefs });
    const kinds = alerts.map((alert) => alert.kind);
    assert.ok(kinds.includes("price_change"));
    assert.ok(kinds.includes("liquidity_decrease"));
    assert.ok(kinds.includes("volume_change"));
    assert.ok(kinds.includes("freshness_staleness"));
    assert.ok(kinds.includes("price_dispersion"));
    assert.ok(kinds.includes("buy_sell_shift"));
    assert.ok(kinds.includes("verification_worsened"));

    const priceAlert = alerts.find((alert) => alert.kind === "price_change");
    assert.equal(priceAlert.previousValue, 1);
    assert.equal(priceAlert.currentValue, 1.2);
    assert.ok(Math.abs(priceAlert.changePct - 20) < 1e-9);
    assert.equal(priceAlert.evidence.previous.priceUSD, 1);
    assert.equal(priceAlert.evidence.current.priceUSD, 1.2);
    assert.equal(priceAlert.currentGeneratedAt, CUR_AT);
    assert.ok(alerts.find((alert) => alert.kind === "liquidity_decrease").detail.includes("30.0%"));
  });

  test("missing current values do not become change alerts", () => {
    const previous = makeReport();
    const current = makeReport({
      generatedAt: CUR_AT,
      priceUSD: null,
      liquidityUSD: null,
      volume24hUSD: null,
      updatedMinsAgo: null,
      findings: [finding("price.freshness", "not_checked")],
    });
    assert.deepEqual(diffInvestigations(previous, current, { preferences: prefs }), []);
  });

  test("new attention findings alert once with finding evidence", () => {
    const previous = makeReport();
    const current = makeReport({
      generatedAt: CUR_AT,
      verificationStatus: "attention_required",
      findings: [
        finding("identity.mint_exists", "verified"),
        finding("identity.supply_consistency", "attention_required", "External supply differs from mint account"),
      ],
    });
    const alerts = diffInvestigations(previous, current, { preferences: prefs });
    const alert = alerts.find((alert) => alert.kind === "new_attention_finding");
    assert.ok(alert);
    assert.equal(alert.severity, "high");
    assert.deepEqual(alert.evidence.findingIds, ["identity.supply_consistency"]);
  });

  test("completeness drop is reported as data availability, not a token failure", () => {
    const previous = makeReport();
    const current = makeReport({
      generatedAt: CUR_AT,
      verificationStatus: "not_enough_data",
      findings: [finding("price.freshness", "not_checked")],
      completeness: {
        completed: 12,
        totalFindings: 20,
        coveragePct: 60,
        couldNotPerform: 8,
        verified: 12,
        warnings: 0,
        attentionRequired: 0,
        notEnoughData: 5,
        notChecked: 3,
        missingFields: ["holder_count", "ohlcv_last_close"],
      },
    });
    const alerts = diffInvestigations(previous, current, { preferences: prefs });
    assert.ok(alerts.some((alert) => alert.kind === "data_completeness_decreased"));
    assert.equal(alerts.some((alert) => alert.kind === "verification_worsened"), false);
    assert.equal(alerts.some((alert) => alert.severity === "high"), false);
  });

  test("mergeAlerts dedupes by id and sorts by severity", () => {
    const merged = mergeAlerts(
      [{ id: "a1", severity: "medium", title: "One", createdAt: CUR_AT }],
      [
        { id: "a1", severity: "medium", title: "One duplicate", createdAt: CUR_AT },
        { id: "a2", severity: "high", title: "Two", createdAt: PREV_AT },
      ],
    );
    assert.equal(merged.length, 2);
    assert.equal(merged[0].id, "a2");
  });
});
