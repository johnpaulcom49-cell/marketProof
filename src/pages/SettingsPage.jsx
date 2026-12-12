import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Bell,
  Check,
  Database,
  Download,
  Mail,
  RefreshCw,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
} from "lucide-react";
import {
  Card,
  CardHeader,
  PageHeader,
  SegmentedControl,
  Toggle,
} from "../components/ui.jsx";
import {
  DEFAULT_PROFILE,
  DEFAULT_SETTINGS,
  useApp,
} from "../context/AppContext.jsx";
import {
  getMeta,
  integrationSources,
  updateMonitoringPreferences,
} from "../services/api.js";
import { NGN_PER_USD_SAMPLE, priceUSD } from "../lib/format.js";
import usePageTitle from "../lib/usePageTitle.js";

const inputClass =
  "w-full rounded-md border border-line bg-ink-900 px-3 py-2 text-sm text-paper placeholder:text-faint transition focus:border-mint-400/60 focus:outline-none focus:ring-1 focus:ring-mint-400/20";

const CURRENCIES = [
  { value: "USD", label: "USD ($)" },
  { value: "NGN", label: "NGN (₦)" },
];

function ProfileCard({ draft, setDraft }) {
  return (
    <Card>
      <CardHeader
        title="Profile"
        subtitle="Displayed in the workspace and on shared reports"
        action={
          <span className="inline-flex items-center gap-1.5 rounded border border-line bg-ink-900 px-2 py-0.5 text-[10px] text-faint">
            <UserRound className="h-3 w-3" aria-hidden /> Workspace profile
          </span>
        }
      />
      <div className="grid gap-4 p-5 sm:grid-cols-2">
        <div>
          <label htmlFor="settings-name" className="mb-1.5 block text-xs font-medium text-paper">
            Full name
          </label>
          <input
            id="settings-name"
            className={inputClass}
            value={draft.profile.name}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                profile: { ...current.profile, name: event.target.value },
              }))
            }
            placeholder="Your name"
          />
        </div>
        <div>
          <label htmlFor="settings-role" className="mb-1.5 block text-xs font-medium text-paper">
            Role / context
          </label>
          <input
            id="settings-role"
            className={inputClass}
            value={draft.profile.role}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                profile: { ...current.profile, role: event.target.value },
              }))
            }
            placeholder="e.g. Trader — Lagos"
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="settings-email" className="mb-1.5 block text-xs font-medium text-paper">
            Email for alerts
          </label>
          <input
            id="settings-email"
            type="email"
            className={inputClass}
            value={draft.profile.email}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                profile: { ...current.profile, email: event.target.value },
              }))
            }
            placeholder="you@example.com"
          />
          <p className="mt-1.5 text-[10px] leading-relaxed text-faint">
            Saved to this browser and to the workspace profile when the API is reachable. No email
            is sent until delivery is configured.
          </p>
        </div>
      </div>
    </Card>
  );
}

function PreferencesCard({ draft, setDraft }) {
  const previewPrice = priceUSD(184.32, draft.settings.currency);

  return (
    <Card>
      <CardHeader
        title="Display & alert thresholds"
        subtitle="These values drive the UI and are saved as workspace monitoring preferences"
        action={<SlidersHorizontal className="h-4 w-4 text-faint" aria-hidden />}
      />
      <div className="divide-y divide-line-soft">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <p className="text-sm font-medium text-paper">Display currency</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">
              Converts USD-denominated values for display. The NGN rate is a display constant, not
              a live FX quote.
            </p>
            <p className="mt-1.5 font-mono text-[10px] text-faint">
              Example: {previewPrice}
              {draft.settings.currency === "NGN" && ` · ₦${NGN_PER_USD_SAMPLE}/USD display rate`}
            </p>
          </div>
          <SegmentedControl
            label="Display currency"
            options={CURRENCIES}
            value={draft.settings.currency}
            onChange={(value) =>
              setDraft((current) => ({
                ...current,
                settings: { ...current.settings, currency: value },
              }))
            }
          />
        </div>

        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="settings-stale"
              className="mb-1.5 block text-xs font-medium text-paper"
            >
              Stale-price warning after
            </label>
            <div className="flex items-center gap-2">
              <input
                id="settings-stale"
                type="number"
                min="1"
                max="1440"
                className={inputClass}
                value={draft.settings.stalePriceAlertMins}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    settings: {
                      ...current.settings,
                      stalePriceAlertMins: Number(event.target.value),
                    },
                  }))
                }
              />
              <span className="text-xs whitespace-nowrap text-faint">minutes</span>
            </div>
          </div>
          <div>
            <label
              htmlFor="settings-spread"
              className="mb-1.5 block text-xs font-medium text-paper"
            >
              Source-spread warning above
            </label>
            <div className="flex items-center gap-2">
              <input
                id="settings-spread"
                type="number"
                min="0.1"
                max="50"
                step="0.1"
                className={inputClass}
                value={draft.settings.spreadAlertPct}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    settings: {
                      ...current.settings,
                      spreadAlertPct: Number(event.target.value),
                    },
                  }))
                }
              />
              <span className="text-xs whitespace-nowrap text-faint">percent</span>
            </div>
          </div>
          <div>
            <label htmlFor="settings-polling" className="mb-1.5 block text-xs font-medium text-paper">
              Monitoring interval
            </label>
            <div className="flex items-center gap-2">
              <input
                id="settings-polling"
                type="number"
                min="1"
                max="1440"
                className={inputClass}
                value={draft.settings.pollingIntervalMinutes ?? 15}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    settings: { ...current.settings, pollingIntervalMinutes: Number(event.target.value) },
                  }))
                }
              />
              <span className="text-xs whitespace-nowrap text-faint">minutes</span>
            </div>
          </div>
          <div>
            <label htmlFor="settings-price-change" className="mb-1.5 block text-xs font-medium text-paper">
              Price-change alert at
            </label>
            <div className="flex items-center gap-2">
              <input
                id="settings-price-change"
                type="number"
                min="0.1"
                max="100"
                step="0.1"
                className={inputClass}
                value={draft.settings.priceChangeAlertPct ?? 5}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    settings: { ...current.settings, priceChangeAlertPct: Number(event.target.value) },
                  }))
                }
              />
              <span className="text-xs whitespace-nowrap text-faint">percent</span>
            </div>
          </div>
          <div>
            <label htmlFor="settings-liquidity-drop" className="mb-1.5 block text-xs font-medium text-paper">
              Liquidity-decrease alert at
            </label>
            <div className="flex items-center gap-2">
              <input
                id="settings-liquidity-drop"
                type="number"
                min="0.1"
                max="100"
                step="0.1"
                className={inputClass}
                value={draft.settings.liquidityDecreaseAlertPct ?? 20}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    settings: { ...current.settings, liquidityDecreaseAlertPct: Number(event.target.value) },
                  }))
                }
              />
              <span className="text-xs whitespace-nowrap text-faint">percent</span>
            </div>
          </div>
          <div>
            <label htmlFor="settings-volume-change" className="mb-1.5 block text-xs font-medium text-paper">
              Volume-change alert at
            </label>
            <div className="flex items-center gap-2">
              <input
                id="settings-volume-change"
                type="number"
                min="0.1"
                max="1000"
                step="1"
                className={inputClass}
                value={draft.settings.volumeChangeAlertPct ?? 100}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    settings: { ...current.settings, volumeChangeAlertPct: Number(event.target.value) },
                  }))
                }
              />
              <span className="text-xs whitespace-nowrap text-faint">percent</span>
            </div>
          </div>
          <p className="text-[10px] leading-relaxed text-faint sm:col-span-2">
            Thresholds are saved to the workspace and used when monitoring alerts are generated
            from stored verification findings and snapshot-to-snapshot changes. Shorter polling
            intervals use more provider requests.
          </p>
        </div>
      </div>
    </Card>
  );
}

function NotificationsCard({ draft, setDraft }) {
  return (
    <Card>
      <CardHeader
        title="Notifications"
        subtitle="Choose which checks should surface as alerts"
        action={<Bell className="h-4 w-4 text-faint" aria-hidden />}
      />
      <div className="divide-y divide-line-soft">
        <div className="p-5">
          <Toggle
            label="Scheduled monitoring"
            description="Periodically re-investigate watchlist tokens and alert on meaningful changes."
            checked={draft.settings.monitoringEnabled ?? true}
            onChange={(checked) =>
              setDraft((current) => ({
                ...current,
                settings: { ...current.settings, monitoringEnabled: checked },
              }))
            }
          />
        </div>
        <div className="p-5">
          <Toggle
            label="Market-data alerts"
            description="Email me when a watched token breaches a freshness or spread threshold."
            checked={draft.settings.emailAlerts}
            onChange={(checked) =>
              setDraft((current) => ({
                ...current,
                settings: { ...current.settings, emailAlerts: checked },
              }))
            }
          />
        </div>
        <div className="p-5">
          <Toggle
            label="Weekly summary"
            description="A weekly digest of watchlist quality changes and open evidence issues."
            checked={draft.settings.weeklyDigest}
            onChange={(checked) =>
              setDraft((current) => ({
                ...current,
                settings: { ...current.settings, weeklyDigest: checked },
              }))
            }
          />
        </div>
        <div className="flex items-start gap-2.5 px-5 py-3">
          <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-warn" aria-hidden />
          <p className="text-[10px] leading-relaxed text-faint">
            Email delivery is not connected yet. Preferences are stored so the notification
            workflow can be wired without changing this page.
          </p>
        </div>
      </div>
    </Card>
  );
}

export default function SettingsPage() {
  usePageTitle("Settings");
  const {
    settings,
    profile,
    setSettings,
    updateProfile,
    resetLocalData,
    watchlist,
  } = useApp();
  const [draft, setDraft] = useState({
    settings: { ...settings },
    profile: { ...profile },
  });
  const [notice, setNotice] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [sources, setSources] = useState([]);
  const [persistence, setPersistence] = useState(null);

  useEffect(() => {
    let active = true;
    getMeta()
      .then((meta) => {
        if (!active) return;
        setSources(integrationSources(meta));
        setPersistence(meta?.persistence || null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(null), 3200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const save = (event) => {
    event.preventDefault();
    setSettings(draft.settings);
    updateProfile(draft.profile);
    updateMonitoringPreferences({
      stalePriceAlertMins: Number(draft.settings.stalePriceAlertMins),
      spreadAlertPct: Number(draft.settings.spreadAlertPct),
      monitoringEnabled: draft.settings.monitoringEnabled ?? true,
      pollingIntervalMinutes: Number(draft.settings.pollingIntervalMinutes ?? 15),
      priceChangeAlertPct: Number(draft.settings.priceChangeAlertPct ?? 5),
      liquidityDecreaseAlertPct: Number(draft.settings.liquidityDecreaseAlertPct ?? 20),
      volumeChangeAlertPct: Number(draft.settings.volumeChangeAlertPct ?? 100),
      emailAlerts: Boolean(draft.settings.emailAlerts),
      weeklyDigest: Boolean(draft.settings.weeklyDigest),
    }).catch(() => {});
    setNotice("Settings saved.");
  };

  const reset = () => {
    resetLocalData();
    setDraft({ settings: { ...DEFAULT_SETTINGS }, profile: { ...DEFAULT_PROFILE } });
    setConfirmReset(false);
    setNotice("Local workspace data reset.");
  };

  const exportData = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      mode: "live",
      watchlist,
      settings,
      profile,
      note: "MarketProof workspace export. Market values are fetched live and are not included.",
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "marketproof-workspace.json";
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice("Workspace data exported as JSON.");
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Workspace"
        title="Settings"
        description="Manage your profile, display preferences, alert thresholds and integration status."
      />

      <form onSubmit={save} className="space-y-5">
        <div className="grid items-start gap-5 xl:grid-cols-[1fr_330px]">
          <div className="space-y-5">
            <ProfileCard draft={draft} setDraft={setDraft} />
            <PreferencesCard draft={draft} setDraft={setDraft} />
            <NotificationsCard draft={draft} setDraft={setDraft} />

            <Card>
              <CardHeader
                title="Local data"
                subtitle="Profile, watchlist and preferences are stored in this browser and synced to the workspace"
                action={<Download className="h-4 w-4 text-faint" aria-hidden />}
              />
              <div className="flex flex-wrap items-center justify-between gap-3 p-5">
                <div>
                  <p className="text-xs font-medium text-paper">Export workspace data</p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    Download watchlist, profile and preferences as JSON.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={exportData}
                  className="inline-flex items-center gap-1.5 rounded-md border border-line bg-ink-800 px-3 py-1.5 text-xs font-medium text-paper transition hover:bg-ink-750"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden /> Export
                </button>
              </div>
            </Card>
          </div>

          <div className="space-y-5">
            <Card>
              <CardHeader title="Workspace status" subtitle="Current runtime and data mode" />
              <dl className="divide-y divide-line-soft text-xs">
                <div className="flex items-center justify-between gap-3 px-5 py-3">
                  <dt className="text-muted">Data mode</dt>
                  <dd className="inline-flex items-center gap-1.5 font-medium text-mint-300">
                    <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-mint-400" aria-hidden />
                    Live
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 px-5 py-3">
                  <dt className="text-muted">Watched tokens</dt>
                  <dd className="font-medium text-paper tabular-nums">{watchlist.length}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 px-5 py-3">
                  <dt className="text-muted">Persistence</dt>
                  <dd className={persistence?.mode === "supabase" ? "text-mint-300" : "text-faint"}>
                    {persistence
                      ? persistence.mode === "supabase"
                        ? "Supabase"
                        : "Memory fallback"
                      : "Checking…"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 px-5 py-3">
                  <dt className="text-muted">Storage</dt>
                  <dd className="text-faint">localStorage + workspace</dd>
                </div>
              </dl>
              <div className="flex items-center gap-2 border-t border-line-soft px-5 py-2.5 text-[10px] text-faint">
                <ShieldCheck className="h-3 w-3 text-mint-400" aria-hidden />
                Market data is fetched live; credentials stay on the server.
              </div>
            </Card>

            <Card id="data-sources" className="scroll-mt-24">
              <CardHeader
                title="Data sources"
                subtitle="Live providers and persistence reported by the API"
                action={<Database className="h-4 w-4 text-faint" aria-hidden />}
              />
              <ul className="divide-y divide-line-soft">
                {sources.map((source) => (
                  <li key={source.name} className="flex items-start justify-between gap-3 px-5 py-3">
                    <div>
                      <p className="text-xs font-medium text-paper">{source.name}</p>
                      <p className="mt-0.5 text-[10px] leading-relaxed text-faint">{source.detail}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-semibold tracking-wide uppercase ${
                        source.state === "live"
                          ? "border-mint-400/25 bg-mint-400/10 text-mint-300"
                          : "border-line bg-ink-800 text-muted"
                      }`}
                    >
                      {source.state === "live" ? "Live" : "Configured"}
                    </span>
                  </li>
                ))}
                {!sources.length && (
                  <li className="px-5 py-3 text-[11px] text-muted">
                    Checking the API connection…
                  </li>
                )}
              </ul>
              <div className="border-t border-line-soft px-5 py-2.5 text-[10px] leading-relaxed text-faint">
                Configure credentials in <code className="font-mono text-muted">server/.env</code>. See the{" "}
                <Link to="/app/developer" className="font-medium text-muted transition hover:text-paper">
                  developer docs
                </Link>
                .
              </div>
            </Card>

            <Card className="border-red-fail/20">
              <CardHeader
                title="Reset local data"
                subtitle="Clear this browser's watchlist, history and preferences"
                action={<AlertTriangle className="h-4 w-4 text-red-fail" aria-hidden />}
              />
              <div className="p-5">
                <p className="text-[11px] leading-relaxed text-muted">
                  This clears local state. Server-side investigations and findings remain in the
                  workspace.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {confirmReset ? (
                    <>
                      <button
                        type="button"
                        onClick={reset}
                        className="inline-flex items-center gap-1.5 rounded-md border border-red-fail/40 bg-red-fail/10 px-3 py-1.5 text-xs font-semibold text-red-fail transition hover:bg-red-fail/15"
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Confirm reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="rounded-md px-2.5 py-1.5 text-xs font-medium text-muted transition hover:text-paper"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-line bg-ink-800 px-3 py-1.5 text-xs font-medium text-paper transition hover:border-red-fail/30 hover:text-red-fail"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Reset local data
                    </button>
                  )}
                </div>
              </div>
            </Card>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line-soft bg-ink-850 px-4 py-3">
          <p className="text-[11px] leading-relaxed text-faint">
            <span className="text-muted">Changes are saved locally and synced to the workspace.</span>{" "}
            Email delivery is not active yet.
          </p>
          <div className="flex items-center gap-3">
            {notice && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-mint-300" role="status">
                <Check className="h-3.5 w-3.5" aria-hidden /> {notice}
              </span>
            )}
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-md bg-mint-400 px-4 py-2 text-sm font-semibold text-ink-950 transition hover:bg-mint-300"
            >
              <Server className="h-4 w-4" aria-hidden /> Save changes
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
