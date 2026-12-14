import { Link } from "react-router-dom";
import { Bookmark, BookmarkCheck, TrendingDown, TrendingUp, X } from "lucide-react";
import { TokenAvatar, StatusPill, Sparkline, btnGhost } from "./ui.jsx";
import { compactUSD, pct, priceUSD, shortAddress } from "../lib/format.js";
import { useApp } from "../context/AppContext.jsx";
import { tokenVerificationStatus } from "../lib/verdict.js";

export function ChangeCell({ value }) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return <span className="text-xs font-semibold text-faint">—</span>;
  }
  const up = value >= 0;
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-semibold tabular-nums ${
        up ? "text-mint-300" : "text-red-fail"
      }`}
    >
      {up ? (
        <TrendingUp className="h-3.5 w-3.5" aria-hidden />
      ) : (
        <TrendingDown className="h-3.5 w-3.5" aria-hidden />
      )}
      {pct(value)}
    </span>
  );
}

export function TokenIdentityCell({ token }) {
  return (
    <span className="flex items-center gap-3">
      <TokenAvatar token={token} />
      <span className="min-w-0">
        <Link
          to={`/app/report/${token.id}`}
          className="block truncate text-sm font-semibold text-paper transition hover:text-mint-300"
        >
          {token.name}
        </Link>
        <span className="block truncate font-mono text-[11px] text-faint">
          {token.symbol} · {shortAddress(token.mint)}
        </span>
      </span>
    </span>
  );
}

export function WatchButton({ token, size = "md" }) {
  const { isWatched, toggleWatch } = useApp();
  const watched = isWatched(token.id);
  const Icon = watched ? BookmarkCheck : Bookmark;
  return (
    <button
      type="button"
      onClick={() => toggleWatch(token.id)}
      aria-pressed={watched}
      className={
        size === "icon"
          ? `rounded-md border p-2 transition ${
              watched
                ? "border-mint-400/30 bg-mint-400/10 text-mint-300"
                : "border-line bg-ink-800 text-muted hover:border-ink-700 hover:text-paper"
            }`
          : watched
            ? "inline-flex items-center justify-center gap-2 rounded-md border border-mint-400/30 bg-mint-400/10 px-4 py-2 text-sm font-medium text-mint-300 transition hover:bg-mint-400/15"
            : "inline-flex items-center justify-center gap-2 rounded-md border border-line bg-ink-800 px-4 py-2 text-sm font-medium text-paper transition hover:border-ink-700 hover:bg-ink-750"
      }
      title={watched ? "Remove from watchlist" : "Add to watchlist"}
    >
      <Icon className={size === "icon" ? "h-4 w-4" : "h-4 w-4"} aria-hidden />
      {size !== "icon" && (watched ? "On watchlist" : "Add to watchlist")}
    </button>
  );
}

/** Token overview table used by Dashboard (watchlist) and the Watchlist page. */
export function TokenTable({ tokens, currency = "USD", showRemove = false, onRemove }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[320px] text-left max-sm:table-fixed sm:min-w-[560px] lg:min-w-[680px]">
        <thead>
          <tr className="border-b border-line-soft text-[10px] font-semibold tracking-[0.14em] text-faint uppercase">
            <th scope="col" className="py-3 pr-3 pl-5 max-sm:w-[44%]">Token</th>
            <th scope="col" className="px-3 py-3 text-right max-sm:w-[24%]">Price</th>
            <th scope="col" className="hidden px-3 py-3 text-right sm:table-cell">24h</th>
            <th scope="col" className="hidden px-3 py-3 text-right sm:table-cell">Liquidity</th>
            <th scope="col" className="px-3 py-3 text-right max-sm:w-[24%]">Status</th>
            <th scope="col" className="hidden px-3 py-3 lg:table-cell">
              <span className="sr-only">24 hour trend</span>
            </th>
            {showRemove && (
              <th scope="col" className="py-3 pr-5 pl-3 text-right max-sm:w-[12%]">
                <span className="sr-only">Remove</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {tokens.map((token) => (
            <tr
              key={token.id}
              className="border-b border-line-soft/70 transition last:border-0 hover:bg-ink-800/60"
            >
              <td className="py-3 pr-3 pl-5">
                <TokenIdentityCell token={token} />
              </td>
              <td className="px-3 py-3 text-right text-sm font-medium text-paper tabular-nums">
                {priceUSD(token.priceUSD, currency)}
              </td>
              <td className="hidden px-3 py-3 text-right sm:table-cell">
                <ChangeCell value={token.change24h} />
              </td>
              <td className="hidden px-3 py-3 text-right text-sm text-muted tabular-nums sm:table-cell">
                {compactUSD(token.liquidityUSD, currency)}
              </td>
              <td className="px-3 py-3 text-right">
                <StatusPill status={tokenVerificationStatus(token) || "not_checked"} />
              </td>
              <td className="hidden px-3 py-3 lg:table-cell">
                <Sparkline
                  values={token.spark}
                  positive={token.change24h == null ? true : token.change24h >= 0}
                />
              </td>
              {showRemove && (
                <td className="py-3 pr-5 pl-3 text-right">
                  <button
                    type="button"
                    onClick={() => onRemove?.(token.id)}
                    aria-label={`Remove ${token.symbol} from watchlist`}
                    className={`${btnGhost} hover:text-red-fail`}
                  >
                    <X className="h-4 w-4" aria-hidden />
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Compact token row used in recent-investigation and report lists. */
export function TokenMiniRow({ token, meta, right }) {
  return (
    <div className="flex items-center gap-3 px-5 py-3">
      <TokenAvatar token={token} size="sm" />
      <div className="min-w-0 flex-1">
        <Link
          to={`/app/report/${token.id}`}
          className="block truncate text-sm font-medium text-paper transition hover:text-mint-300"
        >
          {token.name}
        </Link>
        <p className="truncate text-[11px] text-faint">{meta}</p>
      </div>
      {right}
    </div>
  );
}
