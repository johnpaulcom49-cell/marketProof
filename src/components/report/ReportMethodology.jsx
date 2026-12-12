import { FlaskConical, Info } from "lucide-react";
import { Card } from "../ui.jsx";
import { timeAgo } from "../../lib/format.js";
import { tokenCompleteness } from "../../lib/verdict.js";

const METHOD = [
  "Separate blockchain facts from external metadata: Solana RPC verifies the mint account, decimals, supply and authorities; name/symbol and flags remain provider metadata.",
  "Calculate price freshness and cross-pool dispersion from returned timestamps and pool prices. Pools from one provider snapshot are not independent verification of that provider.",
  "Measure liquidity from returned reserves only: total returned reserve, distribution, DEX concentration and timestamp currentness. No slippage is estimated without executable depth/quote data.",
  "Examine 24h volume, buy/sell counts and trader-breadth fields, then compare latest completed candle volume/returns with a robust median/MAD baseline.",
  "Classify every finding as Verified, Attention required, Warning, Not enough data or Not checked, with workspace bands for freshness and spread documented in the report.",
];

const LIMITS = [
  "This report describes one snapshot. It is not continuous monitoring.",
  "Returned pools are the provider's market/top-pool set, not a census of every Solana venue.",
  "Missing upstream responses are reported as not enough data or not checked, never as proof of a token problem.",
  "Unusual volume, one-sided flow or an unusual hourly move is descriptive only and is not labelled manipulation or fraud without separate evidence.",
  "MarketProof does not predict prices and does not provide financial advice.",
];

export default function ReportMethodology({ token }) {
  const completeness = tokenCompleteness(token);
  const verification = token.verification;
  const thresholds = verification?.thresholds || token.thresholds;

  return (
    <Card>
      <div className="grid lg:grid-cols-2">
        <div className="border-b border-line-soft p-5 lg:border-r lg:border-b-0">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 text-faint" aria-hidden />
            <h2 className="text-sm font-semibold text-paper">How this report was produced</h2>
          </div>
          <ol className="mt-4 space-y-3">
            {METHOD.map((step, index) => (
              <li key={step} className="flex gap-3 text-xs leading-relaxed text-muted">
                <span className="font-mono text-[10px] font-semibold text-mint-400">
                  0{index + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          {thresholds?.price && (
            <p className="mt-4 border-t border-line-soft pt-3 text-[11px] leading-relaxed text-faint">
              Bands used: fresh ≤{thresholds.price.freshMaxMinutes}m · stale &gt;
              {thresholds.price.staleMaxMinutes}m · pool spread verified ≤
              {thresholds.price.spreadVerifiedMaxPct}% · attention &gt;
              {thresholds.price.spreadAttentionMaxPct}% · supply verified ≤
              {thresholds.identity?.supplyVerifiedMaxDifferencePct}% · concentration warning ≥
              {thresholds.liquidity?.concentrationWarningTopSharePct}% top returned pool.
            </p>
          )}
        </div>
        <div className="p-5">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-amber-warn" aria-hidden />
            <h2 className="text-sm font-semibold text-paper">Limitations</h2>
          </div>
          <ul className="mt-4 space-y-3">
            {LIMITS.map((limit) => (
              <li key={limit} className="flex gap-2.5 text-xs leading-relaxed text-muted">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-faint" aria-hidden />
                <span>{limit}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft px-5 py-3 text-[10px] text-faint">
        <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>Verification engine v{verification?.version || "legacy"}</span>
          <span>Snapshot {timeAgo(token.updatedMinsAgo)}</span>
          <span>Evidence confidence {token.confidence}</span>
          {completeness && (
            <span>
              Coverage {completeness.coveragePct}% ({completeness.completed}/{completeness.totalFindings}{" "}
              evaluable)
            </span>
          )}
        </span>
        <span>{token.provider?.onchain || "Live onchain data"}</span>
      </div>
    </Card>
  );
}
