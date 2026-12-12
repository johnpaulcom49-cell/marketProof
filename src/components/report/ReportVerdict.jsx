import { Card, ScoreBar, ScoreRing } from "../ui.jsx";
import {
  classificationTone,
  tokenCompleteness,
  tokenVerificationLabel,
  tokenVerificationStatus,
  verdictTone,
  toneText,
} from "../../lib/verdict.js";
import { timeAgo } from "../../lib/format.js";

export default function ReportVerdict({ token }) {
  const verificationStatus = tokenVerificationStatus(token);
  const completeness = tokenCompleteness(token);
  const tone = verificationStatus ? classificationTone(verificationStatus) : verdictTone(token.score);
  const checks = token.checks || [];
  const legacyCounts = checks.reduce(
    (acc, check) => ({ ...acc, [check.status]: (acc[check.status] || 0) + 1 }),
    { pass: 0, warn: 0, fail: 0 },
  );
  const footerCounts = completeness
    ? [
        [completeness.verified, "Verified", "text-mint-300"],
        [completeness.attentionRequired + completeness.warnings, "Attention / warnings", completeness.attentionRequired ? "text-red-fail" : "text-amber-warn"],
        [
          completeness.couldNotPerform ?? completeness.notEnoughData + completeness.notChecked,
          "Could not perform",
          "text-faint",
        ],
      ]
    : [
        [legacyCounts.pass, "Passed", "text-mint-300"],
        [legacyCounts.warn, "Warnings", "text-amber-warn"],
        [legacyCounts.fail, "Failed", "text-red-fail"],
      ];

  return (
    <Card className="overflow-hidden">
      <div className="grid lg:grid-cols-[300px_1fr]">
        <div className="border-b border-line-soft p-5 lg:border-r lg:border-b-0">
          <p className="text-[10px] font-semibold tracking-[0.14em] text-faint uppercase">
            Market-data verdict
          </p>
          <div className="mt-4 flex items-center gap-4">
            <ScoreRing score={token.score} size={124} label={verificationStatus ? "Finding balance" : undefined} />
            <div>
              <p className={`text-base leading-snug font-semibold ${toneText[tone]}`}>
                {verificationStatus ? tokenVerificationLabel(token) : token.verdict}
              </p>
              <p className="mt-1.5 text-[11px] text-muted">
                Evidence confidence: <span className="font-semibold text-paper">{token.confidence}</span>
              </p>
              {completeness && (
                <p className="mt-0.5 text-[11px] text-faint">
                  {completeness.completed}/{completeness.totalFindings} checks evaluable ·{" "}
                  {completeness.coveragePct}% coverage
                </p>
              )}
              <p className="mt-0.5 text-[11px] text-faint">
                Snapshot {timeAgo(token.updatedMinsAgo)}
              </p>
            </div>
          </div>
          <p className="mt-4 text-[10px] leading-relaxed text-faint">
            The ring is a compatibility finding balance, not a trust score. Use the classified
            findings and completeness below. This does not indicate whether the token is a good or
            bad investment.
          </p>
        </div>

        <div className="p-5">
          <p className="text-sm leading-relaxed text-muted">{token.summary}</p>
          <div className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2">
            {(token.categories || []).map((category) => (
              <div key={category.key}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-xs font-medium text-paper">{category.label}</p>
                  <span className="text-xs font-semibold text-paper tabular-nums">
                    {category.score}
                  </span>
                </div>
                {category.classificationLabel && (
                  <p className="mt-0.5 text-[10px] text-faint">{category.classificationLabel}</p>
                )}
                <ScoreBar score={category.score} className="mt-1.5" />
                <p className="mt-1.5 text-[11px] leading-relaxed text-faint">{category.note}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 divide-x divide-line-soft border-t border-line-soft text-center">
        {footerCounts.map(([value, label, toneClass]) => (
          <div key={label} className="px-4 py-3">
            <p className={`text-lg font-semibold tabular-nums ${toneClass}`}>{value}</p>
            <p className="text-[10px] tracking-wide text-faint uppercase">{label}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}
