import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, ShieldCheck } from "lucide-react";
import { Card, SampleBadge, StatusIcon, StatusPill, TokenAvatar } from "../ui.jsx";
import TokenSearch from "../TokenSearch.jsx";
import { getSampleToken } from "../../data/sampleTokens.js";
import { priceUSD, pct, shortAddress, timeAgo } from "../../lib/format.js";

const QUICK_TOKENS = [
  { symbol: "SOL", id: "sol" },
  { symbol: "USDC", id: "usdc" },
  { symbol: "JUP", id: "jup" },
  { symbol: "WIF", id: "wif" },
];

export default function HeroSection() {
  const sample = getSampleToken("wif");
  const keyChecks = sample.checks.filter((check) => check.status !== "pass").slice(0, 3);
  const sampleStatus = keyChecks.some((check) => check.status === "fail")
    ? "attention_required"
    : keyChecks.some((check) => check.status === "warn")
      ? "warning"
      : "verified";

  return (
    <section className="relative overflow-hidden border-b border-line-soft">
      <div aria-hidden className="hero-grid absolute inset-0" />
      <div aria-hidden className="hero-glow absolute inset-0" />

      <div className="relative mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.04fr_0.96fr] lg:items-center lg:gap-14 lg:py-24">
        <div className="rise">
          <div className="inline-flex items-center gap-2 rounded-full border border-line bg-ink-900/80 px-3 py-1">
            <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-mint-400" aria-hidden />
            <span className="text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
              Market-data verification for Solana
            </span>
          </div>

          <h1 className="mt-6 max-w-[16ch] text-[40px] leading-[1.06] font-semibold tracking-[-0.035em] text-paper sm:text-[52px]">
            Don&apos;t just read the price.{" "}
            <span className="text-mint-400">Verify the market</span> behind it.
          </h1>

          <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-muted sm:text-base">
            MarketProof investigates the data behind any Solana token — identity, price
            freshness, liquidity             and consistency within returned market data — and returns an evidence-backed
            report you can actually defend.
          </p>

          <div className="mt-7 max-w-xl">
            <TokenSearch
              size="lg"
              placeholder="Enter a ticker, token name or Solana mint address…"
            />
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-faint">Try</span>
              {QUICK_TOKENS.map((token) => (
                <Link
                  key={token.id}
                  to={`/app/investigate?q=${token.id}`}
                  className="rounded border border-line bg-ink-900 px-2 py-1 font-mono text-[11px] font-medium text-muted transition hover:border-mint-400/40 hover:text-mint-300"
                >
                  {token.symbol}
                </Link>
              ))}
              <span className="ml-1 hidden text-faint sm:inline">
                · demonstration dataset
              </span>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-faint">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-mint-400" aria-hidden />
              No wallet connection
            </span>
            <span>Sample data clearly labelled</span>
            <span>Not financial advice</span>
          </div>
        </div>

        {/* Product preview — an actual sample report, clearly marked. */}
        <div className="rise rise-2 relative">
          <div className="absolute -inset-x-6 -inset-y-4 -z-10 rounded-2xl bg-mint-400/[0.035] blur-2xl" aria-hidden />
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line-soft px-5 py-3">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-semibold tracking-[0.14em] text-faint uppercase">
                  Investigation report
                </span>
                <span className="font-mono text-[10px] text-faint">#MP-2481</span>
              </div>
              <SampleBadge />
            </div>

            <div className="flex items-start justify-between gap-4 px-5 pt-4">
              <div className="flex items-center gap-3">
                <TokenAvatar token={sample} size="lg" />
                <div>
                  <p className="text-sm font-semibold text-paper">
                    {sample.name} <span className="font-medium text-muted">{sample.symbol}</span>
                  </p>
                  <p className="font-mono text-[11px] text-faint">
                    {shortAddress(sample.mint, 6, 5)} · Solana
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold text-paper tabular-nums">
                  {priceUSD(sample.priceUSD)}
                </p>
                <p
                  className={`text-[11px] tabular-nums ${
                    sample.change24h >= 0 ? "text-mint-300" : "text-red-fail"
                  }`}
                >
                  {pct(sample.change24h)} 24h
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-[auto_1fr] items-center gap-4 border-y border-line-soft bg-ink-900/50 px-5 py-4">
              <div className="flex min-h-[86px] min-w-[116px] flex-col justify-center gap-2 rounded-md border border-line-soft bg-ink-850 px-3">
                <span className="text-[9px] font-semibold tracking-[0.12em] text-faint uppercase">
                  Sample status
                </span>
                <StatusPill status={sampleStatus} />
              </div>
              <div>
                <p className="text-sm font-semibold text-paper">{sample.verdict}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Price is {sample.updatedMinsAgo} minutes stale while DEX pools moved{" "}
                  <span className="font-medium text-paper">4.6%</span>.
                </p>
                <p className="mt-2 text-[10px] text-faint">
                  Updated {timeAgo(sample.updatedMinsAgo)} · Confidence {sample.confidence}
                </p>
              </div>
            </div>

            <div className="px-5 py-2">
              {keyChecks.map((check) => (
                <div
                  key={check.name}
                  className="flex items-center gap-2.5 border-b border-line-soft/60 py-2.5 last:border-0"
                >
                  <StatusIcon status={check.status} className="h-4 w-4 shrink-0" />
                  <span className="min-w-0 flex-1 truncate text-xs text-muted">{check.name}</span>
                  <span className="font-mono text-[11px] text-paper">{check.observed}</span>
                  <StatusPill status={check.status} />
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-line-soft px-5 py-3">
              <span className="text-[10px] text-faint">
                Illustrative source labels · simulated values
              </span>
              <Link
                to={`/app/report/${sample.id}`}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-mint-300 transition hover:text-mint-200"
              >
                Open live WIF report <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            </div>
          </Card>

          <div className="mt-3 flex items-center justify-between px-1 text-[10px] text-faint">
            <span>Demonstration output — values are simulated.</span>
            <Link
              to="/app/investigate"
              className="inline-flex items-center gap-1 font-medium text-muted transition hover:text-paper"
            >
              Run your own <ArrowRight className="h-3 w-3" aria-hidden />
            </Link>
          </div>
        </div>
      </div>

      {/* Capability strip — concrete, no invented customer statistics. */}
      <div className="relative border-t border-line-soft bg-ink-950/70">
        <div className="mx-auto grid max-w-6xl grid-cols-2 divide-x divide-line-soft px-4 sm:grid-cols-3 sm:px-6 lg:grid-cols-5">
          {[
            ["Identity", "Mint & metadata"],
            ["Freshness", "Update cadence"],
            ["Liquidity", "Pool depth"],
            ["Activity", "Volume quality"],
            ["Consistency", "Pool dispersion"],
          ].map(([title, detail]) => (
            <div key={title} className="px-3 py-4 first:pl-0 sm:px-5">
              <p className="text-[11px] font-semibold tracking-wide text-paper">{title}</p>
              <p className="mt-0.5 text-[10px] text-faint">{detail}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
