import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  Bookmark,
  CircleAlert,
  Database,
  FileText,
  Gauge,
  Plus,
  SearchCheck,
  ShieldCheck,
} from "lucide-react";
import { Card, CardHeader, EmptyState, PageHeader } from "../components/ui.jsx";
import TokenSearch from "../components/TokenSearch.jsx";
import { TokenTable } from "../components/tokens.jsx";
import StatCard from "../components/dashboard/StatCard.jsx";
import AlertsPanel from "../components/dashboard/AlertsPanel.jsx";
import ReportsPanel from "../components/dashboard/ReportsPanel.jsx";
import RecentPanel from "../components/dashboard/RecentPanel.jsx";
import { useApp } from "../context/AppContext.jsx";
import {
  getDashboardData,
  getMeta,
  getMonitoringStatus,
  getWatchlistQuotes,
  integrationSources,
} from "../services/api.js";
import usePageTitle from "../lib/usePageTitle.js";

const QUICK = [
  { id: "sol", symbol: "SOL" },
  { id: "wif", symbol: "WIF" },
  { id: "jup", symbol: "JUP" },
];

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function DashboardPage() {
  usePageTitle("Dashboard");
  const { profile, watchlist, recent, currency } = useApp();
  const [watchTokens, setWatchTokens] = useState([]);
  const [dashboard, setDashboard] = useState({
    reports: [],
    alerts: [],
    recent: [],
    datasetSize: 0,
  });
  const [sources, setSources] = useState([]);
  const [persistence, setPersistence] = useState(null);
  const [monitoringStatus, setMonitoringStatus] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.allSettled([getWatchlistQuotes(watchlist), getDashboardData(), getMeta(), getMonitoringStatus()]).then(
      ([quotes, data, meta, monitoring]) => {
        if (!active) return;
        setWatchTokens(quotes.status === "fulfilled" && Array.isArray(quotes.value) ? quotes.value : []);
        setDashboard(
          data.status === "fulfilled" && data.value
            ? data.value
            : { reports: [], alerts: [], recent: [], datasetSize: 0 },
        );
        if (meta.status === "fulfilled") {
          setSources(integrationSources(meta.value));
          setPersistence(meta.value?.persistence || null);
        }
        if (monitoring.status === "fulfilled") {
          setMonitoringStatus(monitoring.value);
        }
        const failure = [quotes, data].find((result) => result.status === "rejected");
        setError(
          failure
            ? failure.reason?.message || "The API is unreachable. Start it with pnpm dev:api."
            : null,
        );
      },
    );
    return () => {
      active = false;
    };
  }, [watchlist]);

  const recentEntries = useMemo(() => {
    const local = recent.filter((entry) => entry.token);
    if (local.length) return local.slice(0, 5);
    return (dashboard.recent || []).slice(0, 5);
  }, [recent, dashboard.recent]);

  const reviewStatuses = new Set(["warning", "attention_required"]);
  const needsReview = watchTokens.filter((token) =>
    reviewStatuses.has(token.verificationStatus || token.verificationSummary?.overallStatus),
  ).length;
  const alerts = dashboard.alerts || [];
  const highAlerts = alerts.filter((alert) => alert.severity === "high").length;
  const firstName = profile.name?.trim()?.split(" ")[0];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Workspace overview"
        title={firstName ? `${greeting()}, ${firstName}.` : greeting()}
        description="Monitor the market-data quality of the tokens you follow. Every figure is fetched from live onchain sources when you open the workspace."
        actions={
          <Link
            to="/app/investigate"
            className="inline-flex items-center gap-1.5 rounded-md bg-mint-400 px-3.5 py-2 text-sm font-semibold text-ink-950 transition hover:bg-mint-300"
          >
            <Plus className="h-4 w-4" aria-hidden /> New investigation
          </Link>
        }
      />

      {error && (
        <div className="flex items-start gap-2.5 rounded-md border border-amber-warn/25 bg-amber-warn/[0.06] px-4 py-3 text-xs leading-relaxed text-amber-warn">
          <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          <span>
            {error} Market figures shown below may be incomplete until the API is reachable.
          </span>
        </div>
      )}

      {/* Token search — the primary action in the workspace. */}
      <Card className="rise overflow-hidden">
        <div className="grid gap-5 p-5 md:grid-cols-[0.85fr_1.15fr] md:items-center">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.14em] text-mint-400 uppercase">
              Token search
            </p>
            <h2 className="mt-1.5 text-base font-semibold text-paper">
              What are you checking today?
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Enter a ticker, name or Solana mint address. Any SPL mint can be investigated.
            </p>
          </div>
          <div>
            <TokenSearch />
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="text-faint">Try</span>
              {QUICK.map((token) => (
                <Link
                  key={token.id}
                  to={`/app/investigate?q=${token.id}`}
                  className="rounded border border-line bg-ink-900 px-1.5 py-0.5 font-mono text-[10px] text-muted transition hover:border-mint-400/40 hover:text-mint-300"
                >
                  {token.symbol}
                </Link>
              ))}
              <Link
                to="/app/investigate"
                className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-muted transition hover:text-paper"
              >
                Investigation history <ArrowRight className="h-3 w-3" aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard
          label="Watchlist"
          value={watchlist.length}
          unit="tokens"
          hint="Synced to this workspace"
          icon={Bookmark}
        />
        <StatCard
          label="Needs review"
          value={watchlist.length && !watchTokens.length ? "—" : needsReview}
          unit={needsReview === 1 ? "token" : "tokens"}
          hint="Warnings or attention-required findings in latest quotes"
          icon={Gauge}
          tone={needsReview ? "warn" : "default"}
        />
        <StatCard
          label="Open alerts"
          value={alerts.length || "—"}
          unit={alerts.length ? "signals" : undefined}
          hint={`${highAlerts} high-severity from stored findings`}
          icon={Bell}
          tone={highAlerts > 0 ? "danger" : "default"}
        />
        <StatCard
          label="Stored reports"
          value={dashboard.datasetSize || "—"}
          unit="tokens"
          hint="Snapshots in this workspace"
          icon={FileText}
        />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[1.55fr_1fr]">
        <Card>
          <CardHeader
            title="Watchlist overview"
            subtitle="Live quote snapshots for the tokens you track"
            action={
              <Link
                to="/app/watchlist"
                className="text-[11px] font-semibold text-mint-300 transition hover:text-mint-200"
              >
                Manage watchlist
              </Link>
            }
          />
          {watchTokens.length ? (
            <TokenTable tokens={watchTokens} currency={currency} />
          ) : (
            <EmptyState
              icon={Bookmark}
              title="Your watchlist is empty"
              detail="Add a token to track its market-data quality here."
              action={
                <Link
                  to="/app/investigate"
                  className="inline-flex items-center gap-1.5 rounded-md bg-mint-400 px-3 py-1.5 text-xs font-semibold text-ink-950"
                >
                  <SearchCheck className="h-3.5 w-3.5" aria-hidden /> Find a token
                </Link>
              }
            />
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft px-5 py-2.5 text-[10px] text-faint">
            <span>Quotes are cached on the server to respect provider rate limits.</span>
            <Link to="/app/watchlist" className="font-medium text-muted transition hover:text-paper">
              Open watchlist
            </Link>
          </div>
        </Card>

        <AlertsPanel alerts={alerts} />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[1.35fr_1fr]">
        <ReportsPanel reports={dashboard.reports || []} />
        <RecentPanel entries={recentEntries} />
      </div>

      <Card>
        <CardHeader
          title="Data coverage"
          subtitle="Integrations reported by the running API"
          action={<Database className="h-4 w-4 text-faint" aria-hidden />}
        />
        <div className="grid divide-y divide-line-soft sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3 xl:grid-cols-6">
          {sources.map((source) => (
            <div key={source.name} className="px-5 py-4 sm:border-r sm:border-line-soft sm:last:border-0">
              <div className="flex items-center gap-2">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    source.state === "unavailable"
                      ? "bg-red-fail"
                      : source.state === "live"
                        ? "bg-mint-400"
                        : "bg-amber-warn"
                  }`}
                  aria-hidden
                />
                <p className="text-xs font-medium text-paper">{source.name}</p>
              </div>
              <p className="mt-1 text-[10px] leading-relaxed text-faint">{source.detail}</p>
            </div>
          ))}
          {!sources.length && (
            <p className="px-5 py-4 text-xs text-muted">Integration status unavailable.</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line-soft px-5 py-2.5 text-[10px] text-faint">
          {persistence?.mode === "unavailable" ? (
            <CircleAlert className="h-3 w-3 shrink-0 text-red-fail" aria-hidden />
          ) : (
            <ShieldCheck className="h-3 w-3 shrink-0 text-mint-400" aria-hidden />
          )}
          <span>
            {persistence
              ? `Persistence: ${
                  persistence.mode === "supabase"
                    ? "Supabase"
                    : persistence.mode === "unavailable"
                      ? "unavailable"
                      : "in-process memory"
                }.`
              : "See Settings for integration status."}
          </span>
          <span aria-hidden>·</span>
          <span>
            {monitoringStatus
              ? monitoringStatus.enabled
                ? `Monitoring every ${monitoringStatus.intervalMinutes}m${monitoringStatus.running ? " · cycle running" : ""}${monitoringStatus.lastRun?.finishedAt ? ` · last run ${new Date(monitoringStatus.lastRun.finishedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false })}` : " · awaiting first scheduled run"}`
                : "Scheduled monitoring is off in workspace preferences."
              : "Monitoring status unavailable."}
          </span>
        </div>
      </Card>
    </div>
  );
}
