/** Shared tones for legacy score fields and verification classifications. */
export function verdictTone(score) {
  if (score >= 80) return "strong";
  if (score >= 65) return "caution";
  return "weak";
}

export const toneStyles = {
  strong: "border-mint-400/30 bg-mint-400/10 text-mint-300",
  caution: "border-amber-warn/30 bg-amber-warn/10 text-amber-warn",
  weak: "border-red-fail/30 bg-red-fail/10 text-red-fail",
};

export const toneText = {
  strong: "text-mint-300",
  caution: "text-amber-warn",
  weak: "text-red-fail",
};

export const CLASSIFICATION_LABELS = {
  verified: "Verified",
  attention_required: "Attention required",
  warning: "Warning",
  not_enough_data: "Not enough data",
  not_checked: "Not checked",
};

export function classificationLabel(classification) {
  return CLASSIFICATION_LABELS[classification] || classification || "Unknown";
}

export function classificationTone(classification) {
  if (classification === "verified") return "strong";
  if (classification === "attention_required") return "weak";
  return "caution";
}

export function tokenVerificationStatus(token) {
  return (
    token?.verificationStatus ||
    token?.verification?.overallStatus ||
    token?.verificationSummary?.overallStatus ||
    null
  );
}

export function tokenVerificationLabel(token) {
  return (
    token?.verificationStatusLabel ||
    token?.verification?.overallStatusLabel ||
    token?.verificationSummary?.overallStatusLabel ||
    classificationLabel(tokenVerificationStatus(token))
  );
}

export function tokenCompleteness(token) {
  return token?.completeness || token?.verification?.completeness || token?.verificationSummary?.completeness || null;
}

export function checkClassification(check) {
  if (check?.classification) return check.classification;
  if (check?.status === "pass") return "verified";
  if (check?.status === "fail") return "attention_required";
  if (check?.status === "warn") return "warning";
  return null;
}
