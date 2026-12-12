import { Link } from "react-router-dom";
import { ArrowLeft, ScanSearch } from "lucide-react";
import { Card, EmptyState } from "../ui.jsx";

export default function InvestigateNotFound({ query, onClear }) {
  return (
    <Card className="rise">
      <EmptyState
        icon={ScanSearch}
        title={`No token resolved for “${query}”`}
        detail="The mint was not found by Solana RPC or the onchain market index. Check the address, or try a ticker from the registry such as SOL, JUP, WIF, BONK, PYTH or JTO."
        action={
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1.5 rounded-md border border-line bg-ink-800 px-3.5 py-2 text-xs font-medium text-paper transition hover:bg-ink-750"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Clear search
          </button>
        }
      />
      <div className="border-t border-line-soft px-5 py-4">
        <p className="text-[10px] font-semibold tracking-[0.14em] text-faint uppercase">
          Try a known token
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {[
            ["sol", "SOL"],
            ["jup", "JUP"],
            ["wif", "WIF"],
            ["bonk", "BONK"],
            ["pyth", "PYTH"],
            ["jto", "JTO"],
          ].map(([id, symbol]) => (
            <Link
              key={id}
              to={`/app/investigate?q=${id}`}
              className="rounded border border-line bg-ink-900 px-2.5 py-1 font-mono text-[11px] text-muted transition hover:border-mint-400/40 hover:text-mint-300"
            >
              {symbol}
            </Link>
          ))}
        </div>
      </div>
    </Card>
  );
}
