import { Printer } from "lucide-react";
import { Card, CopyButton, TokenAvatar } from "../ui.jsx";
import { ChangeCell, WatchButton } from "../tokens.jsx";
import { compactUSD, priceUSD, shortAddress, timeAgo } from "../../lib/format.js";

export default function ReportHeader({ token, currency }) {
  const provider = token.provider || {};
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-5 p-5">
        <div className="flex min-w-0 items-start gap-4">
          <TokenAvatar token={token} size="lg" />
          <div className="min-w-0">
            <p className="text-[10px] font-semibold tracking-[0.14em] text-faint uppercase">
              Investigation report · MP-{token.id.toUpperCase()}
            </p>
            <h1 className="mt-1 flex flex-wrap items-center gap-2 text-xl font-semibold tracking-tight text-paper">
              {token.name}
              <span className="font-mono text-sm font-medium text-faint">{token.symbol}</span>
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] text-muted">{shortAddress(token.mint, 10, 8)}</span>
              <CopyButton value={token.mint} label="Copy mint" />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded border border-line bg-ink-900 px-1.5 py-0.5 text-[10px] font-medium text-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-mint-400" aria-hidden />
                Solana
              </span>
              {provider.onchain && (
                <span className="text-[10px] text-faint">{provider.onchain}</span>
              )}
              {provider.stale && (
                <span className="rounded border border-amber-warn/25 bg-amber-warn/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-warn uppercase">
                  Cached
                </span>
              )}
              <span className="text-[10px] text-faint">
                {token.updatedMinsAgo === null
                  ? "No recent trade timestamp"
                  : `Updated ${timeAgo(token.updatedMinsAgo)}`}
              </span>
            </div>
          </div>
        </div>

        <div className="text-left sm:text-right">
          <p className="text-2xl font-semibold tracking-tight text-paper tabular-nums">
            {priceUSD(token.priceUSD, currency)}
          </p>
          <div className="mt-1 flex items-center gap-2 sm:justify-end">
            <ChangeCell value={token.change24h} />
            <span className="text-[10px] text-faint">24h</span>
          </div>
          <p className="mt-2 text-[11px] text-muted tabular-nums">
            24h volume {compactUSD(token.volume24hUSD, currency)}
          </p>
        </div>
      </div>

      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-line-soft bg-ink-900/40 px-5 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <WatchButton token={token} />
          <CopyButton value={typeof window !== "undefined" ? window.location.href : ""} label="Copy link" />
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden text-[10px] text-faint sm:inline">
            Report reflects a single onchain snapshot
          </span>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-md border border-line bg-ink-800 px-3 py-1.5 text-xs font-medium text-paper transition hover:bg-ink-750"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden /> Print
          </button>
        </div>
      </div>
    </Card>
  );
}
