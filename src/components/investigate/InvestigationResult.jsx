import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight, CheckCircle2 } from "lucide-react";
import { Card, CopyButton, TokenAvatar } from "../ui.jsx";
import ReportSummary from "../ReportSummary.jsx";
import SourceComparison from "../report/SourceComparison.jsx";
import { WatchButton } from "../tokens.jsx";
import { useApp } from "../../context/AppContext.jsx";
import { shortAddress, timeAgo } from "../../lib/format.js";

export default function InvestigationResult({ token, query }) {
  const { currency } = useApp();
  const provider = token.provider || {};

  return (
    <div className="space-y-5">
      {token.storage?.error && (
        <div
          className="flex items-start gap-2.5 rounded-md border border-amber-warn/30 bg-amber-warn/[0.06] px-4 py-3 text-xs text-amber-warn"
          role="status"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p>
            This investigation completed, but the report could not be saved to the workspace.
            It will not appear in persisted history until storage is available and the investigation
            is run again.
          </p>
        </div>
      )}
      <Card className="rise overflow-hidden border-mint-400/20">
        <div className="flex flex-wrap items-start justify-between gap-4 p-5">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-full border border-mint-400/30 bg-mint-400/10 text-mint-400">
              <CheckCircle2 className="h-4.5 w-4.5" aria-hidden />
            </span>
            <div>
              <p className="text-[10px] font-semibold tracking-[0.14em] text-mint-400 uppercase">
                Investigation complete
              </p>
              <h2 className="mt-1 flex flex-wrap items-center gap-2 text-lg font-semibold text-paper">
                <TokenAvatar token={token} size="sm" />
                {token.name} <span className="font-medium text-muted">{token.symbol}</span>
                <span className="text-sm font-normal text-faint">resolved</span>
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Query <span className="font-mono text-paper">“{query}”</span> matched the{" "}
                {token.symbol} token record. Snapshot updated {timeAgo(token.updatedMinsAgo)}.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <WatchButton token={token} />
            <Link
              to={`/app/report/${token.id}`}
              className="inline-flex items-center gap-2 rounded-md bg-mint-400 px-4 py-2 text-sm font-semibold text-ink-950 transition hover:bg-mint-300"
            >
              Open full report <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>
      </Card>

      <div className="grid items-start gap-5 lg:grid-cols-[1.08fr_0.92fr]">
        <ReportSummary token={token} currency={currency} />

        <div className="space-y-5">
          <Card className="overflow-hidden">
            <SourceComparison
              sources={token.sources}
              currency={currency}
              thresholds={token.verification?.thresholds?.price || token.thresholds?.price}
            />
          </Card>

          <Card>
            <div className="border-b border-line-soft px-5 py-3">
              <h3 className="text-sm font-semibold text-paper">Investigation details</h3>
            </div>
            <dl className="divide-y divide-line-soft text-xs">
              <div className="flex items-center justify-between gap-4 px-5 py-2.5">
                <dt className="text-faint">Original query</dt>
                <dd className="font-mono text-paper">{query}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 px-5 py-2.5">
                <dt className="text-faint">Resolved mint</dt>
                <dd className="flex items-center gap-1.5 font-mono text-paper">
                  {shortAddress(token.mint, 6, 5)}
                  <CopyButton value={token.mint} label="Copy" />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 px-5 py-2.5">
                <dt className="text-faint">Price history</dt>
                <dd className="text-paper tabular-nums">
                  {token.priceHistory?.length ?? 0} hourly candles
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 px-5 py-2.5">
                <dt className="text-faint">Sources checked</dt>
                <dd className="text-paper tabular-nums">{token.sources.length}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 px-5 py-2.5">
                <dt className="text-faint">Evidence confidence</dt>
                <dd className="font-medium text-paper">{token.confidence}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 px-5 py-2.5">
                <dt className="text-faint">Data mode</dt>
                <dd className="inline-flex items-center gap-1.5 font-medium text-mint-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-mint-400" aria-hidden />
                  {provider.onchain || "Live onchain"}
                  {provider.keyless ? " · keyless" : ""}
                </dd>
              </div>
            </dl>
          </Card>

          <Link
            to="/app/investigate"
            className="flex items-center justify-between rounded-lg border border-line-soft bg-ink-850 px-4 py-3 text-xs text-muted transition hover:border-line hover:text-paper"
          >
            <span>Investigate another token</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}
