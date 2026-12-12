import {
  CLASSIFICATION,
  CLASSIFICATION_LABELS,
  legacyStatusForClassification,
} from "./thresholds.js";

const DEFAULT_SEVERITY = {
  verified: "info",
  attention_required: "attention",
  warning: "warning",
  not_enough_data: "unknown",
  not_checked: "unknown",
};

/** Create a traceable finding with both taxonomy and legacy fields. */
export function makeFinding({
  id,
  module,
  name,
  classification,
  summary,
  source,
  observed,
  expected,
  observedAt = null,
  collectedAt,
  evidence = {},
  missingFields = [],
  limitation = null,
  severity,
}) {
  return {
    id,
    module,
    name,
    classification,
    classificationLabel: CLASSIFICATION_LABELS[classification] || classification,
    status: legacyStatusForClassification(classification),
    severity: severity || DEFAULT_SEVERITY[classification] || "unknown",
    summary,
    source,
    observed,
    expected,
    observedAt,
    collectedAt,
    evidence: {
      source,
      observed,
      expected,
      observedAt,
      collectedAt,
      ...evidence,
    },
    missingFields: [...new Set(missingFields.filter(Boolean))],
    limitation,
  };
}

export function countClassifications(findings = []) {
  const counts = {
    verified: 0,
    attention_required: 0,
    warning: 0,
    not_enough_data: 0,
    not_checked: 0,
  };
  for (const finding of findings) {
    if (Object.prototype.hasOwnProperty.call(counts, finding.classification)) {
      counts[finding.classification] += 1;
    }
  }
  return counts;
}

export function rollupClassification(findings = []) {
  const counts = countClassifications(findings);
  if (counts.attention_required > 0) return CLASSIFICATION.ATTENTION_REQUIRED;
  if (counts.warning > 0) return CLASSIFICATION.WARNING;
  if (counts.verified > 0) return CLASSIFICATION.VERIFIED;
  if (counts.not_enough_data > 0) return CLASSIFICATION.NOT_ENOUGH_DATA;
  return CLASSIFICATION.NOT_CHECKED;
}

/**
 * Transparent compatibility balance for existing score-shaped consumers.
 * Verified = 1, warning = 0.5, attention required = 0. Unevaluated findings
 * are excluded. This is not a trust score; consumers should prefer
 * classification counts and completeness.
 */
export function findingBalancePct(findings = []) {
  const counts = countClassifications(findings);
  const evaluable = counts.verified + counts.warning + counts.attention_required;
  if (!evaluable) return null;
  return Math.round(((counts.verified + counts.warning * 0.5) / evaluable) * 100);
}

export function evidenceCoveragePct(findings = []) {
  if (!findings.length) return 0;
  const counts = countClassifications(findings);
  const completed = counts.verified + counts.warning + counts.attention_required;
  return Math.round((completed / findings.length) * 100);
}

export function summarizedModule({ key, label, findings, metrics = {}, limitations = [], summary }) {
  const missingFields = [...new Set(findings.flatMap((finding) => finding.missingFields || []))];
  const classification = rollupClassification(findings);
  return {
    key,
    label,
    status: classification,
    classification,
    classificationLabel: CLASSIFICATION_LABELS[classification],
    summary:
      summary ||
      findings.find((finding) => finding.classification === CLASSIFICATION.ATTENTION_REQUIRED)?.summary ||
      findings.find((finding) => finding.classification === CLASSIFICATION.WARNING)?.summary ||
      findings.find((finding) => finding.classification === CLASSIFICATION.VERIFIED)?.summary ||
      "This module could not be evaluated from the returned data.",
    counts: countClassifications(findings),
    coveragePct: evidenceCoveragePct(findings),
    findingBalancePct: findingBalancePct(findings),
    findings,
    metrics,
    missingFields,
    limitations: [...new Set(limitations.filter(Boolean))],
  };
}
