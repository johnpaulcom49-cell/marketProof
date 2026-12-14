import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Bell, Bookmark, Gauge, Plus, RefreshCw, TriangleAlert } from "lucide-react";
import {
  Card,
  CardHeader,
  EmptyState,
  PageHeader,
  SegmentedControl,
  StatusPill,
  TokenAvatar,
} from "../components/ui.jsx";
import { tokenVerificationStatus } from "../lib/verdict.js";
import TokenSearch from "../components/TokenSearch.jsx";
import { TokenTable } from "../components/tokens.jsx";
import StatCard from "../components/dashboard/StatCard.jsx";
import AlertsPanel from "../components/dashboard/AlertsPanel.jsx";
import { useApp } from "../context/AppContext.jsx";
import {
  getCatalog,
  getMonitoringAlerts,
  getWatchlistQuotes,
  runMonitoringCheck,
} from "../services/api.js";
import usePageTitle from "../lib/usePageTitle.js";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "attention", label: "Needs review" },
];

const REVIEW_STATUSES = new Set(["attention_required", "warning"]);
const STATUS_PRIORITY = {
  attention_required: 0,
  warning: 1,
  not_enough_data: 2,
  not_checked: 3,
  verified: 4,
};

export default function WatchlistPage() {
  usePageTitle("Watchlist");
  const { watchlist, toggleWatch, currency } = useApp();
  const [tokens, setTokens] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [checking, setChecking] = useState(false);
  const [monitorNotice, setMonitorNotice] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    getWatchlistQuotes(watchlist)
      .then((result) => {
        if (!active) return;
        setTokens(Array.isArray(result) ? result : []);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setTokens([]);
        setError(err.message || "Quotes could not be loaded.");
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [watchlist, refreshKey]);

  useEffect(() => {
    let active = true;
    getMonitoringAlerts(watchlist)
      .then((result) => {
        if (active && Array.isArray(result)) setAlerts(result);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [watchlist]);

  useEffect(() => {
    let active = true;
    getCatalog()
      .then((result) => {
        if (active && Array.isArray(result)) setCatalog(result);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const attention = tokens.filter((token) => REVIEW_STATUSES.has(tokenVerificationStatus(token)));
  const incomplete = tokens.filter((token) =>
    ["not_enough_data", "not_checked"].includes(tokenVerificationStatus(token)),
  );
  const watchedAlerts = alerts.filter((alert) => watchlist.includes(alert.tokenId));
  const filtered = filter === "attention" ? attention : tokens;
  const suggestions = catalog.filter((token) => !watchlist.includes(token.id)).slice(0, 4);

  const sortedQuality = useMemo(
    () =>
      [...tokens].sort(
        (a, b) =>
          (STATUS_PRIORITY[tokenVerificationStatus(a)] ?? 5) -
          (STATUS_PRIORITY[tokenVerificationStatus(b)] ?? 5),
      ),
    [tokens],
  );

  const checkNow = async () => {
    if (checking || !watchlist.length) return;
    setChecking(true);
    setMonitorNotice(null);
    try {
      const result = await runMonitoringCheck(watchlist);
      if (Array.isArray(result.alerts)) setAlerts(result.alerts);
      setRefreshKey((key) => key + 1);
      const detected = result.changeAlerts?.length || 0;
      setMonitorNotice(
        `Checked ${result.checked} token${result.checked === 1 ? "" : "s"} · ${detected} change alert${detected === 1 ? "" : "s"} detected${result.failed ? ` · ${result.failed} failed` : ""}.`,
      );
    } catch (err) {
      setError(err.message || "Monitoring check could not run.");
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Monitoring"
        title="Watchlist"
        description="Keep a short list of tokens whose market-data quality you want to revisit. Quotes are fetched live, and scheduled monitoring re-checks them for meaningful changes."
        actions={
          <button
            type="button"
            onClick={checkNow}
            disabled={checking || !watchlist.length}
            className="inline-flex items-center gap-1.5 rounded-md bg-mint-400 px-3.5 py-2 text-sm font-semibold text-ink-950 transition hover:bg-mint-300 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${checking ? "animate-spin" : ""}`} aria-hidden />
            {checking ? "Checking…" : "Check now"}
          </button>
        }
      />

      {monitorNotice && (
        <p className="rounded-md border border-mint-400/25 bg-mint-400/[0.06] px-4 py-2.5 text-xs text-mint-300">
          {monitorNotice}
        </p>
      )}

      <Card className="p-5">
        <div className="grid gap-4 md:grid-cols-[1.2fr_0.8fr] md:items-center">
          <div>
            <TokenSearch placeholder="Find a token to investigate…" />
            <p className="mt-2 text-[11px] text-faint">
              New tokens are added after you investigate them.{" "}
              <Link to="/app/investigate" className="font-medium text-muted transition hover:text-paper">
                Run an investigation
              </Link>
            </p>
          </div>
          <div className="border-t border-line-soft pt-3 md:border-t-0 md:border-l md:pt-0 md:pl-5">
            <p className="text-[10px] font-semibold tracking-[0.14em] text-faint uppercase">
              Quick add
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {suggestions.length ? (
                suggestions.map((token) => (
                  <button
                    key={token.id}
                    type="button"
                    onClick={() => toggleWatch(token)}
                    className="inline-flex items-center gap-1 rounded border border-line bg-ink-900 px-2 py-1 text-[11px] text-muted transition hover:border-mint-400/40 hover:text-mint-300"
                  >
                    <Plus className="h-3 w-3" aria-hidden />
                    <span className="font-mono">{token.symbol}</span>
                  </button>
                ))
              ) : (
                <span className="text-[11px] text-faint">
                  {catalog.length ? "Every registry token is already tracked." : "Registry unavailable."}
                </span>
              )}
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Tracked" value={watchlist.length} unit="tokens" hint="Synced to this workspace" icon={Bookmark} />
        <StatCard
          label="Needs review"
          value={watchlist.length && !tokens.length ? "—" : attention.length}
          unit={attention.length === 1 ? "token" : "tokens"}
          hint="Latest quotes with warning or attention-required findings"
          icon={Gauge}
          tone={attention.length ? "warn" : "default"}
        />
        <StatCard
          label="Evidence incomplete"
          value={watchlist.length && !tokens.length ? "—" : incomplete.length}
          unit="tokens"
          hint="Checks without enough returned data"
          icon={TriangleAlert}
          tone={incomplete.length ? "warn" : "default"}
        />
        <StatCard
          label="Watchlist alerts"
          value={watchedAlerts.length}
          unit="signals"
          hint="From stored verification findings"
          icon={Bell}
          tone={watchedAlerts.some((alert) => alert.severity === "high") ? "danger" : "default"}
        />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[1.55fr_1fr]">
        <Card className="min-w-0">
          <CardHeader
            title="Tracked tokens"
            subtitle="Remove a token at any time; it is stored in the workspace and this browser."
            action={
              <SegmentedControl
                label="Filter watchlist"
                options={FILTERS.map((item) => ({
                  ...item,
                  label: item.value === "attention" ? `Needs review ${attention.length}` : item.label,
                }))}
                value={filter}
                onChange={setFilter}
              />
            }
          />
          {error && (
            <p className="border-b border-line-soft px-5 py-2.5 text-[11px] text-amber-warn">
              {error} Quotes will retry on the next refresh.
            </p>
          )}
          {filtered.length ? (
            <TokenTable
              tokens={filtered}
              currency={currency}
              showRemove
              onRemove={toggleWatch}
            />
          ) : (
            <EmptyState
              icon={Bookmark}
              title={
                !loaded && watchlist.length
                  ? "Loading quotes…"
                  : tokens.length
                      ? "No warnings or attention-required findings"
                      : error
                        ? "Quotes unavailable"
                        : "No tokens tracked yet"
              }
              detail={
                tokens.length
                    ? "The latest quotes contain no warning or attention-required classifications. Missing checks remain unknown."
                    : error
                      ? "The watchlist is saved, but quotes could not be loaded. Check the API connection and retry."
                      : "Investigate a token and add it to the watchlist to monitor its market data."
              }
              action={
                <Link
                  to="/app/investigate"
                  className="inline-flex items-center gap-1.5 rounded-md bg-mint-400 px-3 py-1.5 text-xs font-semibold text-ink-950"
                >
                  Investigate a token <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </Link>
              }
            />
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft px-5 py-2.5 text-[10px] text-faint">
            <span>Statuses reflect the latest market-only check; full reports include additional checks.</span>
            <Link to="/app/settings" className="font-medium text-muted transition hover:text-paper">
              Configure alert thresholds
            </Link>
          </div>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader
              title="Evidence snapshot"
              subtitle="Warnings and attention-required findings appear first"
              action={
                <span className="font-mono text-[10px] text-faint">{tokens.length} tracked</span>
              }
            />
            {sortedQuality.length ? (
              <ul className="divide-y divide-line-soft">
                {sortedQuality.map((token) => (
                  <li key={token.id} className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <TokenAvatar token={token} size="sm" />
                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/app/report/${token.id}`}
                          className="block truncate text-xs font-semibold text-paper transition hover:text-mint-300"
                        >
                          {token.name}{" "}
                          <span className="font-normal text-faint">{token.symbol}</span>
                        </Link>
                        <StatusPill status={tokenVerificationStatus(token) || "not_checked"} />
                      </div>
                      <span className="text-[10px] text-faint">
                        {token.verificationSummary?.completeness?.coveragePct ?? "—"}% evidence coverage
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-8 text-center text-xs text-muted">
                Add a token to see current classifications.
              </p>
            )}
          </Card>

          <AlertsPanel alerts={watchedAlerts} />
        </div>
      </div>
    </div>
  );
}
