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
