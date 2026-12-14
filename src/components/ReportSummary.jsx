import { Link } from "react-router-dom";
import { ArrowRight, Clock3 } from "lucide-react";
import { Card, StatusIcon, StatusPill, TokenAvatar } from "./ui.jsx";
import {
  checkClassification,
  tokenVerificationLabel,
  tokenVerificationStatus,
} from "../lib/verdict.js";
import { compactUSD, priceUSD, shortAddress, timeAgo } from "../lib/format.js";

/**
 * Condensed, evidence-backed report summary.
 * Used on the landing page (sample demonstration) and as a reusable summary
 * pattern before opening the full report.
 */
export default function ReportSummary({ token, currency = "USD", compact = false }) {
  const verificationStatus = tokenVerificationStatus(token);
  const statusOrder = {
    verified: 0,
    not_checked: 1,
    not_enough_data: 2,
    warning: 3,
    attention_required: 4,
  };
  const worst = [...(token.checks || [])]
    .filter((check) => checkClassification(check) !== "verified")
    .sort(
      (a, b) =>
        (statusOrder[checkClassification(b)] ?? 0) - (statusOrder[checkClassification(a)] ?? 0),
    )
    .slice(0, compact ? 2 : 3);
  const status =
    verificationStatus ||
    (worst[0] ? checkClassification(worst[0]) : token.checks?.length ? "verified" : "not_checked");

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line-soft px-5 py-4">
        <div className="flex items-center gap-3">
          <TokenAvatar token={token} size="lg" />
          <div>
            <p className="text-base font-bold text-paper">
              {token.name} <span className="font-medium text-muted">{token.symbol}</span>
            </p>
            <p className="font-mono text-xs text-faint">{shortAddress(token.mint, 8, 6)}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-lg leading-none font-bold text-paper tabular-nums">
            {priceUSD(token.priceUSD, currency)}
          </p>
          <p className="mt-1 text-xs text-muted tabular-nums">
            24h vol {compactUSD(token.volume24hUSD, currency)}
          </p>
        </div>
      </div>

      <div className="grid sm:grid-cols-[auto_1fr] sm:gap-6">
        <div className="flex items-center gap-4 px-5 py-5 sm:flex-col sm:items-start sm:justify-center sm:gap-2 sm:border-r sm:border-line-soft">
          <div className="flex min-h-[88px] min-w-[120px] items-center justify-center rounded-md border border-line-soft bg-ink-900 px-3">
            <StatusPill status={status} />
          </div>
          <div className="sm:max-w-[130px]">
            <p className="text-xs font-semibold text-paper">
              {verificationStatus ? tokenVerificationLabel(token) : token.verdict}
            </p>
            <p className="mt-1.5 flex items-center gap-1 text-[11px] text-faint">
              <Clock3 className="h-3 w-3" aria-hidden /> Updated {timeAgo(token.updatedMinsAgo)}
            </p>
          </div>
        </div>
        <div className="space-y-3 px-5 py-5">
          {token.categories.slice(0, compact ? 3 : 5).map((category) => (
            <div key={category.key} className="border-b border-line-soft pb-3 last:border-0 last:pb-0">
              <p className="text-xs font-medium text-paper">{category.label}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">{category.note}</p>
            </div>
          ))}
        </div>
      </div>

      <ul className="divide-y divide-line-soft border-t border-line-soft">
        {worst.map((check) => (
          <li key={check.name} className="flex items-start gap-2.5 px-5 py-2.5 text-xs">
            <StatusIcon status={checkClassification(check)} className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="flex-1 leading-relaxed text-muted">
              <span className="font-medium text-paper">{check.name}</span> — observed{" "}
              <span className="font-mono text-paper">{check.observed}</span>
              {checkClassification(check) !== "verified" && (
                <>
                  {" "}
                  vs expected <span className="font-mono text-paper">{check.expected}</span>
                </>
              )}
            </span>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft px-5 py-3">
        <span className="text-[11px] text-faint">
          Evidence confidence: <span className="font-semibold text-muted">{token.confidence}</span>
        </span>
        <Link
          to={`/app/report/${token.id}`}
          className="inline-flex items-center gap-1 text-xs font-semibold text-mint-300 transition hover:text-mint-400"
        >
          Full report <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>
    </Card>
  );
}
