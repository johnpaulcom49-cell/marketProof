import { Card, CardHeader, StatusPill } from "../ui.jsx";
import { tokenCompleteness } from "../../lib/verdict.js";

const MODULE_ORDER = ["identity", "price", "liquidity", "activity", "dataQuality"];

function formatDateTime(value) {
  if (!value) return "unknown";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "unknown";
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function CountLine({ counts }) {
  if (!counts) return null;
  const parts = [
    counts.verified ? `${counts.verified} verified` : null,
    counts.attention_required ? `${counts.attention_required} attention` : null,
    counts.warning ? `${counts.warning} warning` : null,
    counts.not_enough_data ? `${counts.not_enough_data} not enough data` : null,
    counts.not_checked ? `${counts.not_checked} not checked` : null,
  ].filter(Boolean);
  return <p className="mt-1 text-[10px] text-faint">{parts.join(" · ") || "No findings"}</p>;
}

export default function VerificationPanel({ token }) {
  const verification = token?.verification;
  const completeness = tokenCompleteness(token) || verification?.completeness;
  if (!verification || !completeness) return null;

  const modules = MODULE_ORDER.map((key) => verification.modules?.[key]).filter(Boolean);
  const warnings = verification.warnings || [];
  const thresholds = verification.thresholds || token.thresholds;
  const couldNotPerform =
    completeness.couldNotPerform ?? completeness.notEnoughData + completeness.notChecked;

  return (
    <Card id="verification" className="scroll-mt-24 overflow-hidden">
      <CardHeader
        title="Verification engine"
        subtitle={`Classified findings from returned evidence · collected ${formatDateTime(verification.collectedAt || completeness.collectedAt)}`}
        action={<StatusPill status={verification.overallStatus} />}
      />

      <div className="grid grid-cols-2 divide-line-soft border-b border-line-soft sm:grid-cols-4 sm:divide-x">
        {[
          ["Completed", `${completeness.completed}/${completeness.totalFindings}`, "evaluable checks"],
          ["Verified", completeness.verified, "evidence matched"],
          ["Attention required", completeness.attentionRequired, "review before relying"],
          ["Could not perform", couldNotPerform, `${completeness.notEnoughData} not enough · ${completeness.notChecked} not checked`],
        ].map(([label, value, hint]) => (
          <div key={label} className="px-5 py-4">
            <p className="text-[10px] font-semibold tracking-[0.12em] text-faint uppercase">{label}</p>
            <p className="mt-1 text-xl font-semibold text-paper tabular-nums">{value}</p>
            <p className="mt-0.5 text-[10px] text-faint">{hint}</p>
          </div>
        ))}
      </div>

      {warnings.length > 0 && (
        <div className="border-b border-line-soft px-5 py-4">
          <p className="text-[10px] font-semibold tracking-[0.14em] text-amber-warn uppercase">
            Important warnings
          </p>
          <ul className="mt-3 space-y-2.5">
            {warnings.slice(0, 4).map((warning) => (
              <li key={warning.id} className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-paper">{warning.name}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{warning.summary}</p>
                </div>
                <StatusPill status={warning.classification} />
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid divide-y divide-line-soft lg:grid-cols-2 lg:divide-y-0">
        <ul className="divide-y divide-line-soft">
          {modules.map((module) => (
            <li key={module.key} className="px-5 py-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-paper">{module.label}</p>
                  <CountLine counts={module.counts} />
                </div>
                <StatusPill status={module.classification || module.status} />
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">{module.summary}</p>
              {module.missingFields?.length > 0 && (
                <p className="mt-2 text-[10px] leading-relaxed text-faint">
                  Missing: {module.missingFields.join(", ")}
                </p>
              )}
            </li>
          ))}
        </ul>

        <div className="border-line-soft px-5 py-4 lg:border-l">
          <p className="text-[10px] font-semibold tracking-[0.14em] text-faint uppercase">
            Sources used
          </p>
          <ul className="mt-3 space-y-2.5">
            {(completeness.sourcesUsed || []).map((source) => (
              <li key={source.key} className="flex items-start justify-between gap-3 text-[11px]">
                <span className="min-w-0">
                  <span className="block truncate font-medium text-paper">{source.name}</span>
                  <span className="block text-faint">
                    returned {formatDateTime(source.collectedAt)}
                    {source.latestDataAt ? ` · latest data ${formatDateTime(source.latestDataAt)}` : ""}
                  </span>
                  {source.error && (
                    <span className="block text-amber-warn">
                      {source.error.code}: {source.error.message}
                    </span>
                  )}
                </span>
                <span
                  className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-semibold tracking-wide uppercase ${
                    source.status === "available"
                      ? "border-mint-400/25 bg-mint-400/10 text-mint-300"
                      : "border-line bg-ink-800 text-muted"
                  }`}
                >
                  {source.status}
                </span>
              </li>
            ))}
          </ul>

          {completeness.missingFields?.length > 0 && (
            <div className="mt-4 border-t border-line-soft pt-3">
              <p className="text-[10px] font-semibold tracking-[0.14em] text-faint uppercase">
                Missing information
              </p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                {completeness.missingFields.join(", ")}. Missing responses reduce completeness; they are not
                treated as token failures.
              </p>
            </div>
          )}

          {thresholds?.price && (
            <div className="mt-4 border-t border-line-soft pt-3">
              <p className="text-[10px] font-semibold tracking-[0.14em] text-faint uppercase">
                Workspace bands
              </p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                Fresh ≤{thresholds.price.freshMaxMinutes}m · stale &gt;{thresholds.price.staleMaxMinutes}m ·
                pool spread verified ≤{thresholds.price.spreadVerifiedMaxPct}% · attention &gt;
                {thresholds.price.spreadAttentionMaxPct}%.
              </p>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
