import { Link } from "react-router-dom";
import { ArrowLeft, LayoutDashboard, Search } from "lucide-react";
import { Logo } from "../components/ui.jsx";
import TokenSearch from "../components/TokenSearch.jsx";
import usePageTitle from "../lib/usePageTitle.js";

export default function NotFoundPage() {
  usePageTitle("Page not found");

  return (
    <div className="flex min-h-screen flex-col bg-ink-950">
      <header className="border-b border-line-soft">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-4 sm:px-6">
          <Logo />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-16 sm:px-6">
        <p className="font-mono text-xs tracking-[0.2em] text-mint-400 uppercase">Error 404</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-paper">
          This page does not exist.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          The link may be outdated, or the report you are looking for has not been generated. Try
          a token search or return to the workspace.
        </p>

        <div className="mt-6">
          <TokenSearch placeholder="Search a token or mint address…" />
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          <Link
            to="/app"
            className="inline-flex items-center gap-1.5 rounded-md bg-mint-400 px-3.5 py-2 text-sm font-semibold text-ink-950 transition hover:bg-mint-300"
          >
            <LayoutDashboard className="h-4 w-4" aria-hidden /> Open dashboard
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-md border border-line bg-ink-850 px-3.5 py-2 text-sm font-medium text-paper transition hover:bg-ink-800"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden /> Back to home
          </Link>
        </div>

        <p className="mt-8 flex items-center gap-1.5 text-[11px] text-faint">
          <Search className="h-3.5 w-3.5" aria-hidden />
          Live onchain data · Solana RPC + CoinGecko
        </p>
      </main>
    </div>
  );
}
