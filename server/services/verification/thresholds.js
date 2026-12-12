import { asNumber } from "../../utils/normalize.js";

/**
 * Finding classifications used across the verification engine.
 *
 * - verified: the check was performed and the returned evidence matched the
 *   stated expectation.
 * - attention_required: the check was performed and returned evidence
 *   contradicts the expectation or needs review before relying on the data.
 * - warning: the check was performed and returned evidence is unusual,
 *   concentrated, imbalanced or otherwise worth noting. A warning is not proof
 *   of manipulation, fraud or a defective token.
 * - not_enough_data: the returned data was insufficient to perform the check.
 * - not_checked: a required source/prerequisite was unavailable, so the check
 *   was not performed.
 *
 * Missing data must never be reported as a token problem. It is reported as
 * not_enough_data or not_checked so completeness stays visible.
 */
export const CLASSIFICATION = Object.freeze({
  VERIFIED: "verified",
  ATTENTION_REQUIRED: "attention_required",
  WARNING: "warning",
  NOT_ENOUGH_DATA: "not_enough_data",
  NOT_CHECKED: "not_checked",
});

export const CLASSIFICATION_LABELS = Object.freeze({
  verified: "Verified",
  attention_required: "Attention required",
  warning: "Warning",
  not_enough_data: "Not enough data",
  not_checked: "Not checked",
});

/**
 * Legacy pass/warn/fail mapping kept for existing UI components, alerts and
 * database constraints. New consumers should use `classification`.
 */
export function legacyStatusForClassification(classification) {
  switch (classification) {
    case CLASSIFICATION.VERIFIED:
      return "pass";
    case CLASSIFICATION.ATTENTION_REQUIRED:
      return "fail";
    case CLASSIFICATION.WARNING:
    case CLASSIFICATION.NOT_ENOUGH_DATA:
    case CLASSIFICATION.NOT_CHECKED:
    default:
      return "warn";
  }
}

const positiveNumber = (value, fallback) => {
  const parsed = asNumber(value);
  return parsed !== null && parsed > 0 ? parsed : fallback;
};

/**
 * Resolve transparent, configurable thresholds.
 *
 * Freshness and spread values come from workspace monitoring preferences when
 * supplied. The remaining bands are descriptive concentration/robust-outlier
 * bands documented in docs/VERIFICATION.md; they are not universal safety
 * thresholds and are never used to claim a token is good or bad.
 */
export function resolveThresholds(preferences = {}) {
  const freshMaxMinutes = positiveNumber(preferences?.stalePriceAlertMins, 15);
  const spreadVerifiedMaxPct = positiveNumber(preferences?.spreadAlertPct, 1);

  return Object.freeze({
    version: "verification-thresholds-v1",
    price: Object.freeze({
      freshMaxMinutes,
      staleMaxMinutes: Math.max(60, freshMaxMinutes * 4),
      spreadVerifiedMaxPct,
      spreadAttentionMaxPct: Math.max(3, spreadVerifiedMaxPct * 3),
      unusualMove: Object.freeze({
        minCandles: 12,
        robustZThreshold: 5,
      }),
    }),
    identity: Object.freeze({
      supplyVerifiedMaxDifferencePct: 1,
      supplyAttentionMaxDifferencePct: 5,
    }),
    liquidity: Object.freeze({
      // Descriptive share of the *returned* pool set. No absolute USD depth
      // threshold is applied.
      concentrationWarningTopSharePct: 70,
      concentrationAttentionTopSharePct: 90,
      minPoolsForDistribution: 2,
    }),
    activity: Object.freeze({
      baseline: Object.freeze({
        minCandles: 12,
        robustZThreshold: 5,
      }),
      imbalance: Object.freeze({
        minTrades: 100,
        highBuySharePct: 85,
        lowBuySharePct: 15,
      }),
      concentrationWarningTopSharePct: 70,
      concentrationAttentionTopSharePct: 90,
      minPoolsForConcentration: 2,
    }),
  });
}

export const DEFAULT_THRESHOLDS = resolveThresholds();
