import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CircleAlert, FlaskConical } from "lucide-react";
import { Card, PageHeader } from "../components/ui.jsx";
import TokenSearch from "../components/TokenSearch.jsx";
import InvestigationProgress from "../components/investigate/InvestigationProgress.jsx";
import InvestigateIdle from "../components/investigate/InvestigateIdle.jsx";
import InvestigateNotFound from "../components/investigate/InvestigateNotFound.jsx";
import InvestigationResult from "../components/investigate/InvestigationResult.jsx";
import { useApp } from "../context/AppContext.jsx";
import { investigateToken } from "../services/api.js";
import usePageTitle from "../lib/usePageTitle.js";

const QUICK = [
  { id: "sol", symbol: "SOL" },
  { id: "wif", symbol: "WIF" },
  { id: "jup", symbol: "JUP" },
  { id: "bonk", symbol: "BONK" },
];

export default function InvestigatePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = (searchParams.get("q") || "").trim();
  const { recent, recordInvestigation } = useApp();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({
    key: null,
    status: "idle",
    token: null,
    error: null,
  });

  const requestKey = query ? `${query}#${attempt}` : null;
  const status = !query ? "idle" : result.key === requestKey ? result.status : "loading";

  usePageTitle(query ? `Investigating ${query.toUpperCase()}` : "Investigate");

  useEffect(() => {
    if (!query) return undefined;
    let active = true;
    const key = `${query}#${attempt}`;

    investigateToken(query)
      .then((token) => {
        if (!active) return;
        setResult({
          key,
          status: token ? "found" : "notfound",
          token,
          error: null,
        });
        if (token) recordInvestigation(token);
      })
      .catch((error) => {
        if (!active) return;
        setResult({ key, status: "error", token: null, error: error.message });
      });

    return () => {
      active = false;
    };
  }, [query, recordInvestigation, attempt]);

  const recentEntries = useMemo(
    () => recent.filter((entry) => entry.token).slice(0, 5),
    [recent],
  );

  const runSearch = (value) => {
    const next = value.trim();
    if (next === query) {
      setAttempt((current) => current + 1);
      return;
    }
    setSearchParams({ q: next });
  };
  const clearSearch = () => {
    setSearchParams({});
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Investigation"
        title="Investigate a token"
        description="Resolve a Solana token and check whether the market data around it is coherent, current and supported by independent sources."
      />

      <Card className="p-5">
        <TokenSearch
          size="lg"
          initialValue={query}
          onSearch={runSearch}
          placeholder="Enter a ticker, token name or Solana mint address…"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
          <span className="text-faint">Try</span>
          {QUICK.map((token) => (
            <Link
              key={token.id}
              to={`/app/investigate?q=${token.id}`}
              className="rounded border border-line bg-ink-900 px-2 py-0.5 font-mono text-[10px] text-muted transition hover:border-mint-400/40 hover:text-mint-300"
            >
              {token.symbol}
            </Link>
          ))}
          <span className="text-faint">or any Solana mint address</span>
          {query && (
            <button
              type="button"
              onClick={clearSearch}
              className="ml-auto text-[11px] font-medium text-faint transition hover:text-paper"
            >
              Reset
            </button>
          )}
        </div>
      </Card>

      {status === "idle" && <InvestigateIdle recentEntries={recentEntries} />}
      {status === "loading" && <InvestigationProgress query={query} />}
      {status === "found" && <InvestigationResult token={result.token} query={query} />}
      {status === "notfound" && (
        <InvestigateNotFound query={query} onClear={clearSearch} />
      )}
      {status === "error" && (
        <Card className="p-6">
          <div className="flex items-start gap-3">
            <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-fail" aria-hidden />
            <div>
              <h2 className="text-sm font-semibold text-paper">Investigation could not run</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {result.error || "The data service returned an unexpected response."}
              </p>
              <button
                type="button"
                onClick={() => runSearch(query)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-line bg-ink-800 px-3 py-1.5 text-xs font-medium text-paper transition hover:bg-ink-750"
              >
                <FlaskConical className="h-3.5 w-3.5" aria-hidden /> Try again
              </button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
