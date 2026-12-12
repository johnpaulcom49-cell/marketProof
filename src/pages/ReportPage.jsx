import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Bookmark, CircleAlert, FileSearch, RotateCcw } from "lucide-react";
import { Card, CardHeader, EmptyState } from "../components/ui.jsx";
import ReportHeader from "../components/report/ReportHeader.jsx";
import ReportVerdict from "../components/report/ReportVerdict.jsx";
import ReportMetrics from "../components/report/ReportMetrics.jsx";
import PriceHistoryCard from "../components/report/PriceHistoryCard.jsx";
import SourceComparison from "../components/report/SourceComparison.jsx";
import VerificationPanel from "../components/report/VerificationPanel.jsx";
import AgentChat from "../components/report/AgentChat.jsx";
import ChecksTable from "../components/report/ChecksTable.jsx";
import ReportMethodology from "../components/report/ReportMethodology.jsx";
import { useApp } from "../context/AppContext.jsx";
import { getReport } from "../services/api.js";
import usePageTitle from "../lib/usePageTitle.js";

function ReportSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading report">
      <Card className="p-5">
        <div className="flex animate-pulse items-center gap-4">
          <div className="h-11 w-11 rounded-md bg-ink-750" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-24 rounded bg-ink-750" />
            <div className="h-5 w-44 rounded bg-ink-750" />
            <div className="h-3 w-64 rounded bg-ink-800" />
          </div>
          <div className="hidden space-y-2 sm:block">
            <div className="h-6 w-24 rounded bg-ink-750" />
            <div className="h-3 w-32 rounded bg-ink-800" />
          </div>
        </div>
      </Card>
      <Card className="p-5">
        <div className="grid animate-pulse gap-6 lg:grid-cols-[300px_1fr]">
          <div className="h-40 rounded bg-ink-800" />
          <div className="space-y-4">
            <div className="h-3 w-full rounded bg-ink-800" />
            <div className="h-3 w-4/5 rounded bg-ink-800" />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="h-12 rounded bg-ink-800" />
              <div className="h-12 rounded bg-ink-800" />
              <div className="h-12 rounded bg-ink-800" />
              <div className="h-12 rounded bg-ink-800" />
            </div>
          </div>
        </div>
      </Card>
      <Card className="h-24 animate-pulse" />
      <Card className="h-72 animate-pulse" />
    </div>
  );
}

export default function ReportPage() {
  const { tokenId } = useParams();
  const { currency, recordInvestigation } = useApp();
  const [result, setResult] = useState({ tokenId: null, status: "loading", token: null, error: null });
  const status = result.tokenId === tokenId ? result.status : "loading";
  const token = status === "found" ? result.token : null;

  usePageTitle(token ? `${token.symbol} report` : "Investigation report");

  useEffect(() => {
    let active = true;
    getReport(tokenId)
      .then((report) => {
        if (!active) return;
        setResult({ tokenId, status: report ? "found" : "notfound", token: report, error: null });
        if (report) recordInvestigation(report);
      })
      .catch((error) => {
        if (active) {
          setResult({
            tokenId,
            status: error.status === 404 ? "notfound" : "error",
            token: null,
            error: error.message,
          });
        }
      });
    return () => {
      active = false;
    };
  }, [tokenId, recordInvestigation]);

  if (status === "loading") return <ReportSkeleton />;

  if (status === "notfound") {
    return (
      <Card>
        <EmptyState
          icon={FileSearch}
          title="Token not found"
          detail={`“${tokenId}” did not resolve to a Solana token with onchain market data. Check the mint address or investigate by ticker.`}
          action={
            <Link
              to="/app/investigate"
              className="inline-flex items-center gap-1.5 rounded-md bg-mint-400 px-3.5 py-2 text-xs font-semibold text-ink-950 transition hover:bg-mint-300"
            >
              Investigate a token <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          }
        />
      </Card>
    );
  }

  if (status === "error") {
    return (
      <Card className="p-6">
        <div className="flex items-start gap-3">
          <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-fail" aria-hidden />
          <div>
            <h2 className="text-sm font-semibold text-paper">Report could not be generated</h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              {result.error || "The data provider returned an unexpected response."}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                to={`/app/investigate?q=${encodeURIComponent(tokenId)}`}
                className="inline-flex items-center gap-1.5 rounded-md border border-line bg-ink-800 px-3 py-1.5 text-xs font-medium text-paper transition hover:bg-ink-750"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Try again
              </Link>
              <Link
                to="/app"
                className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-muted transition hover:text-paper"
              >
                Back to dashboard
              </Link>
            </div>
          </div>
        </div>
      </Card>
    );
  }

  if (!token) return null;
  const provider = token.provider || {};
  const verificationStatus = token.verificationStatus || token.verification?.overallStatus;
  const recommendation =
    verificationStatus === "attention_required"
      ? "Review the attention-required findings before relying on the displayed price. Re-check a fresh DEX quote immediately before acting."
      : verificationStatus === "warning"
        ? "The snapshot was evaluable with warnings. Confirm the freshest observation and review the flagged dispersion, concentration or activity findings before acting."
        : verificationStatus === "verified"
          ? "The returned evidence matched the documented bands for this snapshot. Re-verify before acting if the market is moving quickly."
          : "Evidence is incomplete for this snapshot. Treat missing checks as unknown, not as failures, and re-run the investigation when more source data is available.";

  return (
    <div className="space-y-5">
      <nav className="no-print flex items-center gap-1.5 text-[11px] text-faint" aria-label="Breadcrumb">
        <Link to="/app" className="transition hover:text-paper">Dashboard</Link>
        <span aria-hidden>/</span>
        <span className="text-muted">Investigation report</span>
        <span aria-hidden>/</span>
        <span className="font-mono text-muted">{token.symbol}</span>
      </nav>

      <ReportHeader token={token} currency={currency} />
      <ReportVerdict token={token} />
      <ReportMetrics token={token} currency={currency} />
      <VerificationPanel token={token} />
      <AgentChat key={token.id} token={token} />

      <div className="grid items-start gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        <PriceHistoryCard token={token} currency={currency} />

        <div className="space-y-5">
          <Card className="overflow-hidden">
            <SourceComparison
              sources={token.sources}
              currency={currency}
              thresholds={token.verification?.thresholds?.price || token.thresholds?.price}
            />
          </Card>

          <Card>
            <CardHeader title="What to do with this report" />
            <div className="space-y-3 px-5 py-4 text-xs leading-relaxed text-muted">
              <p>{recommendation}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Link
                  to="/app/watchlist"
                  className="inline-flex items-center gap-1.5 rounded-md border border-line bg-ink-800 px-2.5 py-1.5 text-[11px] font-medium text-paper transition hover:bg-ink-750"
                >
                  <Bookmark className="h-3.5 w-3.5" aria-hidden /> Open watchlist
                </Link>
                <Link
                  to={`/app/investigate?q=${token.symbol}`}
                  className="inline-flex items-center gap-1.5 rounded-md border border-line bg-ink-800 px-2.5 py-1.5 text-[11px] font-medium text-paper transition hover:bg-ink-750"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Re-investigate
                </Link>
                <Link
                  to="/app/developer#response"
                  className="inline-flex items-center gap-1.5 rounded-md border border-line bg-ink-800 px-2.5 py-1.5 text-[11px] font-medium text-paper transition hover:bg-ink-750"
                >
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden /> API format
                </Link>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <ChecksTable checks={token.checks} />
      <ReportMethodology token={token} />

      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-line-soft pt-4">
        <p className="text-[11px] text-faint">
          Generated {provider.onchain ? `from ${provider.onchain}` : "from live onchain data"}
          {provider.keyless ? " (keyless)" : ""}. Not financial advice.
        </p>
        <div className="flex items-center gap-2">
          <Link
            to="/app/investigate"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-mint-300 transition hover:text-mint-200"
          >
            New investigation <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}
