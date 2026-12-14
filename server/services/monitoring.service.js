import { env } from "../config/env.js";
import { resolveQuery } from "../config/tokens.js";
import { logger, safeError } from "../utils/logger.js";
import {
  getPreferences,
  listMonitoringAlerts,
  listMonitoringRuns,
  listWatchlist,
  listWorkspaceKeys,
  latestInvestigation,
  persistenceStatus,
  saveMonitoringAlert,
  saveMonitoringRun,
} from "./supabase.service.js";
import {
  alertsFromInvestigations,
  getMonitoringAlerts as getFindingAlerts,
  investigate,
  reportSummary,
} from "./investigation.service.js";

/**
 * Continuous watchlist monitoring.
 *
 * A cycle captures the previous stored investigation, runs a fresh real
 * investigation (which persists its own snapshot), diffs the two snapshots
 * with configurable thresholds, and persists change alerts plus a run record.
 * Missing current/previous values never produce change alerts.
 */

const num = (value) => (Number.isFinite(Number(value)) && value !== null && value !== "" ? Number(value) : null);
const finite = (value) => {
  const parsed = num(value);
  return parsed !== null && Number.isFinite(parsed) ? parsed : null;
};

const fmtMoney = (value) => {
  const parsed = finite(value);
  if (parsed === null) return "unknown";
  if (Math.abs(parsed) >= 1e9) return `$${(parsed / 1e9).toFixed(2)}B`;
  if (Math.abs(parsed) >= 1e6) return `$${(parsed / 1e6).toFixed(2)}M`;
  if (Math.abs(parsed) >= 1e3) return `$${(parsed / 1e3).toFixed(1)}K`;
  return `$${parsed.toFixed(parsed < 1 ? 6 : 2)}`;
};
const fmtPct = (value, digits = 1) => {
  const parsed = finite(value);
  return parsed === null ? "unknown" : `${parsed > 0 ? "+" : ""}${parsed.toFixed(digits)}%`;
};
const signedPctChange = (current, previous) => {
  const cur = finite(current);
  const prev = finite(previous);
  if (cur === null || prev === null || prev === 0) return null;
  return ((cur - prev) / Math.abs(prev)) * 100;
};

const STATUS_RANK = {
  verified: 0,
  not_enough_data: 1,
  not_checked: 1,
  warning: 2,
  attention_required: 3,
};

function findingById(report, id) {
  return (report?.verification?.findings || report?.findings || []).find((finding) => finding.id === id) || null;
}

function snapshotMetrics(report) {
  if (!report) return null;
  return {
    generatedAt: report.generatedAt || null,
    priceUSD: report.priceUSD ?? null,
    liquidityUSD: report.liquidityUSD ?? null,
    volume24hUSD: report.volume24hUSD ?? null,
    updatedMinsAgo: report.updatedMinsAgo ?? null,
    spreadPct: report.verification?.modules?.price?.metrics?.poolSpread?.spreadPct ?? null,
    buySharePct: report.verification?.modules?.activity?.metrics?.buySharePct ?? null,
    verificationStatus:
      report.verificationStatus || report.verification?.overallStatus || report.verificationSummary?.overallStatus || null,
    completeness: report.completeness
      ? {
          completed: report.completeness.completed,
          totalFindings: report.completeness.totalFindings,
          coveragePct: report.completeness.coveragePct,
          couldNotPerform: report.completeness.couldNotPerform,
          missingFields: report.completeness.missingFields || [],
        }
      : report.verification?.completeness
        ? {
            completed: report.verification.completeness.completed,
            totalFindings: report.verification.completeness.totalFindings,
            coveragePct: report.verification.completeness.coveragePct,
            couldNotPerform: report.verification.completeness.couldNotPerform,
            missingFields: report.verification.completeness.missingFields || [],
          }
        : null,
  };
}

function resolveThresholdsFromPreferences(preferences = {}) {
  const threshold = (value, fallback) => {
    const parsed = finite(value);
    return parsed !== null && parsed > 0 ? parsed : fallback;
  };
  const staleMins = threshold(preferences.stalePriceAlertMins, 15);
  return {
    staleMaxMinutes: Math.max(60, staleMins * 4),
    spreadAlertPct: threshold(preferences.spreadAlertPct, 1),
    priceChangeAlertPct: threshold(preferences.priceChangeAlertPct, 5),
    liquidityDecreaseAlertPct: threshold(preferences.liquidityDecreaseAlertPct, 20),
    volumeChangeAlertPct: threshold(preferences.volumeChangeAlertPct, 100),
  };
}

/**
 * Pure diff between two stored investigation snapshots. Exported for tests and
 * for reuse by schedulers/API handlers without running investigations.
 */
export function diffInvestigations(previous, current, { preferences = null, thresholds = null } = {}) {
  if (!previous || !current) return [];
  const band = thresholds || resolveThresholdsFromPreferences(preferences || {});
  const alerts = [];
  const coveredFindingIds = new Set();
  const tokenId = current.id || previous.id;
  const symbol = current.symbol || previous.symbol || null;
  const name = current.name || previous.name || null;
  const mint = current.mint || previous.mint || null;
  const previousMetrics = snapshotMetrics(previous);
  const currentMetrics = snapshotMetrics(current);

  const push = ({ kind, title, severity, detail, previousValue = null, currentValue = null, changePct = null, findingIds = [] }) => {
    for (const id of findingIds) coveredFindingIds.add(id);
    alerts.push({
      tokenId,
      mint,
      symbol,
      name,
      severity,
      kind,
      title,
      detail,
      previousValue,
      currentValue,
      changePct,
      previousGeneratedAt: previous.generatedAt || previousMetrics?.generatedAt || null,
      currentGeneratedAt: current.generatedAt || currentMetrics?.generatedAt || null,
      createdAt: current.generatedAt || new Date().toISOString(),
      evidence: {
        previous: previousMetrics,
        current: currentMetrics,
        findingIds,
        thresholds: band,
      },
    });
  };

  const priceChange = signedPctChange(current.priceUSD, previous.priceUSD);
  if (priceChange !== null && Math.abs(priceChange) >= band.priceChangeAlertPct) {
    push({
      kind: "price_change",
      title: "Significant price change",
      severity: Math.abs(priceChange) >= band.priceChangeAlertPct * 2 ? "high" : "medium",
      detail: `${symbol || tokenId} price changed ${fmtPct(priceChange)} from ${fmtMoney(previous.priceUSD)} (${previous.generatedAt || "previous snapshot"}) to ${fmtMoney(current.priceUSD)} (${current.generatedAt || "current snapshot"}). Workspace threshold: ±${band.priceChangeAlertPct}%.`,
      previousValue: finite(previous.priceUSD),
      currentValue: finite(current.priceUSD),
      changePct: priceChange,
      findingIds: ["price.freshness", "price.observations_available"],
    });
  }

  const liquidityChange = signedPctChange(current.liquidityUSD, previous.liquidityUSD);
  if (liquidityChange !== null && liquidityChange <= -band.liquidityDecreaseAlertPct) {
    push({
      kind: "liquidity_decrease",
      title: "Significant liquidity decrease",
      severity: Math.abs(liquidityChange) >= band.liquidityDecreaseAlertPct * 2 ? "high" : "medium",
      detail: `${symbol || tokenId} returned-pool liquidity decreased ${fmtPct(Math.abs(liquidityChange))} from ${fmtMoney(previous.liquidityUSD)} to ${fmtMoney(current.liquidityUSD)}. Workspace threshold: −${band.liquidityDecreaseAlertPct}%.`,
      previousValue: finite(previous.liquidityUSD),
      currentValue: finite(current.liquidityUSD),
      changePct: liquidityChange,
      findingIds: ["liquidity.observations_available", "liquidity.distribution"],
    });
  } else if (liquidityChange !== null && liquidityChange >= band.liquidityDecreaseAlertPct) {
    push({
      kind: "liquidity_increase",
      title: "Significant liquidity increase",
      severity: "medium",
      detail: `${symbol || tokenId} returned-pool liquidity increased ${fmtPct(liquidityChange)} from ${fmtMoney(previous.liquidityUSD)} to ${fmtMoney(current.liquidityUSD)}.`,
      previousValue: finite(previous.liquidityUSD),
      currentValue: finite(current.liquidityUSD),
      changePct: liquidityChange,
      findingIds: ["liquidity.observations_available", "liquidity.distribution"],
    });
  }

  const previousFreshness = findingById(previous, "price.freshness");
  const currentFreshness = findingById(current, "price.freshness");
  const previousAge = finite(previous.updatedMinsAgo);
  const currentAge = finite(current.updatedMinsAgo);
  const becameStale =
    currentAge !== null &&
    currentAge > band.staleMaxMinutes &&
    currentFreshness &&
    ["warning", "attention_required"].includes(currentFreshness.classification) &&
    (previousAge === null || previousAge <= band.staleMaxMinutes) &&
    previousFreshness?.classification !== currentFreshness.classification;
  if (becameStale) {
    push({
      kind: "freshness_staleness",
      title: "Price observation became stale",
      severity: currentFreshness.classification === "attention_required" ? "high" : "medium",
      detail: `${symbol || tokenId} newest price observation moved from ${previousAge ?? "unknown"}m ago to ${currentAge}m ago, beyond the ${band.staleMaxMinutes}m stale band. Evidence: ${currentFreshness.observed || currentFreshness.summary}`,
      previousValue: previousAge,
      currentValue: currentAge,
      changePct: null,
      findingIds: ["price.freshness"],
    });
  }

  const previousSpread = previousMetrics?.spreadPct;
  const currentSpread = currentMetrics?.spreadPct;
  const currentDispersion = findingById(current, "price.cross_pool_dispersion");
  const previousDispersion = findingById(previous, "price.cross_pool_dispersion");
  if (
    currentSpread !== null &&
    currentDispersion &&
    ["warning", "attention_required"].includes(currentDispersion.classification) &&
    ((previousSpread !== null && currentSpread - previousSpread >= band.spreadAlertPct) ||
      previousDispersion?.classification === "verified")
  ) {
    push({
      kind: "price_dispersion",
      title: "Cross-pool price dispersion increased",
      severity: currentDispersion.classification === "attention_required" ? "high" : "medium",
      detail: `${symbol || tokenId} returned-pool spread moved from ${previousSpread === null ? "unknown" : `${previousSpread.toFixed(2)}%`} to ${currentSpread.toFixed(2)}% around the pool median. Pools share one upstream snapshot, so this is not independent provider verification.`,
      previousValue: previousSpread,
      currentValue: currentSpread,
      changePct: previousSpread === null ? null : currentSpread - previousSpread,
      findingIds: ["price.cross_pool_dispersion", "price.aggregator_pool_alignment"],
    });
  }

  const volumeChange = signedPctChange(current.volume24hUSD, previous.volume24hUSD);
  if (volumeChange !== null && Math.abs(volumeChange) >= band.volumeChangeAlertPct) {
    push({
      kind: "volume_change",
      title: "Significant trading-volume change",
      severity: Math.abs(volumeChange) >= band.volumeChangeAlertPct * 2 ? "high" : "medium",
      detail: `${symbol || tokenId} 24h volume changed ${fmtPct(volumeChange)} from ${fmtMoney(previous.volume24hUSD)} to ${fmtMoney(current.volume24hUSD)}. Workspace threshold: ±${band.volumeChangeAlertPct}%.`,
      previousValue: finite(previous.volume24hUSD),
      currentValue: finite(current.volume24hUSD),
      changePct: volumeChange,
      findingIds: ["activity.observations_available", "activity.unusual_volume_baseline"],
    });
  }

  const previousBuyShare = previousMetrics?.buySharePct;
  const currentBuyShare = currentMetrics?.buySharePct;
  const previousTrades = previous.verification?.modules?.activity?.metrics?.transactions?.total ?? null;
  const currentTrades = current.verification?.modules?.activity?.metrics?.transactions?.total ?? null;
  if (
    previousBuyShare !== null &&
    currentBuyShare !== null &&
    previousTrades >= 100 &&
    currentTrades >= 100 &&
    Math.abs(currentBuyShare - previousBuyShare) >= 20
  ) {
    push({
      kind: "buy_sell_shift",
      title: "Buy/sell balance shifted",
      severity: "medium",
      detail: `${symbol || tokenId} buy share in returned pools shifted from ${previousBuyShare.toFixed(1)}% to ${currentBuyShare.toFixed(1)}% (${Math.abs(currentBuyShare - previousBuyShare).toFixed(1)} points). Flow imbalance alone is not evidence of manipulation.`,
      previousValue: previousBuyShare,
      currentValue: currentBuyShare,
      changePct: currentBuyShare - previousBuyShare,
      findingIds: ["activity.buy_sell_balance"],
    });
  }

  const previousStatus = previousMetrics?.verificationStatus;
  const currentStatus = currentMetrics?.verificationStatus;
  if (
    previousStatus &&
    currentStatus &&
    STATUS_RANK[currentStatus] !== undefined &&
    STATUS_RANK[previousStatus] !== undefined &&
    ["warning", "attention_required"].includes(currentStatus) &&
    STATUS_RANK[currentStatus] > STATUS_RANK[previousStatus]
  ) {
    push({
      kind: "verification_worsened",
      title: "Verification status worsened",
      severity: STATUS_RANK[currentStatus] >= 3 ? "high" : "medium",
      detail: `${symbol || tokenId} overall verification moved from ${previousStatus} to ${currentStatus} between snapshots. Review the new or worsened findings in the current report.`,
      previousValue: previousStatus,
      currentValue: currentStatus,
      changePct: null,
      findingIds: [],
    });
  }

  const previousCoverage = previousMetrics?.completeness?.coveragePct;
  const currentCoverage = currentMetrics?.completeness?.coveragePct;
  const previousCouldNot = previousMetrics?.completeness?.couldNotPerform ?? null;
  const currentCouldNot = currentMetrics?.completeness?.couldNotPerform ?? null;
  if (
    previousCoverage !== null &&
    currentCoverage !== null &&
    currentCoverage <= previousCoverage - 20 &&
    currentCouldNot !== null &&
    previousCouldNot !== null &&
    currentCouldNot >= previousCouldNot + 3
  ) {
    push({
      kind: "data_completeness_decreased",
      title: "Evidence completeness decreased",
      severity: "medium",
      detail: `${symbol || tokenId} evaluable coverage fell from ${previousCoverage}% to ${currentCoverage}% (${currentCouldNot} checks could not be performed). This reflects returned-data availability, not a token failure.`,
      previousValue: previousCoverage,
      currentValue: currentCoverage,
      changePct: currentCoverage - previousCoverage,
      findingIds: [],
    });
  }

  const previousAttentionIds = new Set(
    (previous.verification?.findings || []).filter((f) => f.classification === "attention_required").map((f) => f.id),
  );
  const newAttention = (current.verification?.findings || []).filter(
    (finding) =>
      finding.classification === "attention_required" &&
      !previousAttentionIds.has(finding.id) &&
      !coveredFindingIds.has(finding.id),
  );
  for (const finding of newAttention.slice(0, 3)) {
    push({
      kind: "new_attention_finding",
      title: finding.name,
      severity: finding.id.startsWith("identity.") ? "high" : "medium",
      detail: `${symbol || tokenId}: ${finding.summary || finding.observed}`,
      previousValue: null,
      currentValue: null,
      changePct: null,
      findingIds: [finding.id],
    });
  }

  return alerts;
}

const SEVERITY_ORDER = { high: 0, medium: 1, low: 2, info: 3 };

function alertDedupeKey(alert) {
  return [
    alert.tokenId || "",
    alert.kind || alert.title || "",
    alert.title || "",
    alert.currentGeneratedAt || alert.createdAt || "",
  ].join("|");
}

export function mergeAlerts(...groups) {
  const byKey = new Map();
  for (const group of groups) {
    for (const alert of group || []) {
      const key = alert.id ? `id:${alert.id}` : alertDedupeKey(alert);
      if (!byKey.has(key)) byKey.set(key, alert);
    }
  }
  return [...byKey.values()].sort(
    (a, b) =>
      (SEVERITY_ORDER[a.severity] ?? 1) - (SEVERITY_ORDER[b.severity] ?? 1) ||
      new Date(b.createdAt || b.currentGeneratedAt || 0) - new Date(a.createdAt || a.currentGeneratedAt || 0),
  );
}

export async function getAllMonitoringAlerts(ids = [], { workspaceKey = env.workspaceKey } = {}) {
  const findingResult = await getFindingAlerts(ids, { workspaceKey });
  const canonicalIds = ids.length
    ? ids.map((id) => resolveQuery(id)?.id || id)
    : (await listWatchlist(workspaceKey)).map((item) => item.tokenId);
  const changeAlerts = await listMonitoringAlerts({ tokenIds: canonicalIds, limit: 100, workspaceKey });
  return {
    alerts: mergeAlerts(changeAlerts, findingResult.alerts),
    findingAlerts: findingResult.alerts,
    changeAlerts,
    checked: findingResult.checked,
    preferences: findingResult.preferences,
  };
}

const schedulerState = {
  running: false,
  runningWorkspaceKey: null,
  startedAt: null,
  lastRunByWorkspace: new Map(),
  lastScheduledAtByWorkspace: new Map(),
  workspaceCursor: 0,
  initialTimer: null,
  intervalTimer: null,
};

export async function getMonitoringStatus({ workspaceKey = env.workspaceKey } = {}) {
  const preferences = await getPreferences(workspaceKey);
  const intervalMinutes =
    preferences?.pollingIntervalMinutes ?? env.monitoring.intervalMinutes;
  const lastRun = schedulerState.lastRunByWorkspace.get(workspaceKey) || null;
  const lastRunAt = lastRun?.finishedAt || lastRun?.startedAt || null;
  return {
    enabled: env.monitoring.enabled && preferences?.monitoringEnabled !== false,
    schedulerEnabled: env.monitoring.enabled,
    preferencesEnabled: preferences?.monitoringEnabled !== false,
    running: schedulerState.running && schedulerState.runningWorkspaceKey === workspaceKey,
    intervalMinutes,
    initialDelaySeconds: env.monitoring.initialDelaySeconds,
    maxTokensPerRun: env.monitoring.maxTokens,
    maxWorkspacesPerTick: env.monitoring.maxWorkspacesPerTick,
    startedAt: schedulerState.startedAt,
    lastRun,
    lastRunAt,
    nextRunAt:
      lastRunAt && Number.isFinite(new Date(lastRunAt).getTime())
        ? new Date(new Date(lastRunAt).getTime() + intervalMinutes * 60_000).toISOString()
        : null,
    persistence: persistenceStatus(),
  };
}

export async function runMonitoringCycle({
  trigger = "schedule",
  tokenIds = null,
  limit = null,
  workspaceKey = env.workspaceKey,
  investigateFn = investigate,
} = {}) {
  if (schedulerState.running) {
    return {
      skipped: true,
      reason: "already_running",
      trigger,
      status: await getMonitoringStatus({ workspaceKey }),
    };
  }

  schedulerState.running = true;
  schedulerState.runningWorkspaceKey = workspaceKey;
  const startedAt = new Date().toISOString();
  const reports = [];
  const fullReports = [];
  const failures = [];
  const changeAlerts = [];
  let preferences;

  try {
    preferences = await getPreferences(workspaceKey);
    let targets = [];
    if (Array.isArray(tokenIds) && tokenIds.length) {
      targets = [...new Set(tokenIds.map((id) => String(id).trim()).filter(Boolean))];
    } else {
      targets = (await listWatchlist(workspaceKey)).map((item) => item.tokenId);
    }
    const maxTokens =
      limit !== null && Number.isFinite(Number(limit))
        ? Math.min(Math.max(Math.trunc(Number(limit)), 1), 12)
        : tokenIds?.length
          ? Math.min(tokenIds.length, 12)
          : env.monitoring.maxTokens;
    targets = targets.slice(0, maxTokens);

    for (const target of targets) {
      const canonicalId = resolveQuery(target)?.id || target;
      const previousRow = await latestInvestigation(canonicalId, workspaceKey);
      const previousSnapshot = previousRow?.snapshot || null;
      try {
        const { report } = await investigateFn(target, { workspaceKey });
        fullReports.push(report);
        reports.push(reportSummary(report));
        if (previousSnapshot && previousSnapshot.generatedAt !== report.generatedAt) {
          const diffs = diffInvestigations(previousSnapshot, report, { preferences });
          for (const diff of diffs) {
            const saved = await saveMonitoringAlert(diff, workspaceKey);
            changeAlerts.push(saved);
          }
        }
      } catch (error) {
        failures.push({
          id: target,
          code: error.code || "unavailable",
          message: error.message || "Investigation failed",
        });
        logger.warn("monitoring token check failed", { tokenId: canonicalId, error: safeError(error) });
      }
    }

    const finishedAt = new Date().toISOString();
    const findingAlerts = alertsFromInvestigations(
      fullReports.map((report) => ({ tokenId: report.id, snapshot: report, createdAt: report.generatedAt })),
      preferences,
    );
    const alerts = mergeAlerts(changeAlerts, findingAlerts);
    const runRecord = await saveMonitoringRun(
      {
        trigger,
        status: failures.length && !reports.length ? "failed" : failures.length ? "completed_with_failures" : "completed",
        startedAt,
        finishedAt,
        checkedCount: reports.length,
        failedCount: failures.length,
        alertCount: alerts.length,
        tokenIds: targets,
        details: { failures, changeAlertCount: changeAlerts.length, findingAlertCount: findingAlerts.length },
      },
      workspaceKey,
    );

    const lastRun = {
      id: runRecord?.id || null,
      trigger,
      status: runRecord?.status || "completed",
      startedAt,
      finishedAt,
      checkedCount: reports.length,
      failedCount: failures.length,
      alertCount: alerts.length,
      tokenIds: targets,
    };
    schedulerState.lastRunByWorkspace.set(workspaceKey, lastRun);
    if (trigger === "schedule") {
      schedulerState.lastScheduledAtByWorkspace.set(workspaceKey, Date.now());
    }

    return {
      skipped: false,
      trigger,
      startedAt,
      finishedAt,
      checked: reports.length,
      failed: failures.length,
      failures,
      reports,
      alerts,
      changeAlerts,
      findingAlerts,
      preferences,
      run: lastRun,
    };
  } finally {
    schedulerState.running = false;
    schedulerState.runningWorkspaceKey = null;
  }
}

async function schedulerTick() {
  if (schedulerState.running) return;
  try {
    if (!env.monitoring.enabled) return;
    const workspaces = await listWorkspaceKeys();
    if (!workspaces.length) return;

    const batchSize = Math.min(env.monitoring.maxWorkspacesPerTick, workspaces.length);
    const start = schedulerState.workspaceCursor % workspaces.length;
    const selected = Array.from(
      { length: batchSize },
      (_, index) => workspaces[(start + index) % workspaces.length],
    );
    schedulerState.workspaceCursor = (start + batchSize) % workspaces.length;

    for (const workspaceKey of selected) {
      const preferences = await getPreferences(workspaceKey);
      if (preferences?.monitoringEnabled === false) continue;
      const intervalMinutes =
        preferences?.pollingIntervalMinutes ?? env.monitoring.intervalMinutes;
      const previousRun = schedulerState.lastRunByWorkspace.get(workspaceKey);
      const lastScheduledAt =
        schedulerState.lastScheduledAtByWorkspace.get(workspaceKey) ||
        (previousRun?.startedAt ? new Date(previousRun.startedAt).getTime() : null);
      if (
        lastScheduledAt &&
        Number.isFinite(lastScheduledAt) &&
        Date.now() - lastScheduledAt < intervalMinutes * 60_000
      ) {
        continue;
      }
      try {
        await runMonitoringCycle({ trigger: "schedule", workspaceKey });
      } catch (error) {
        logger.warn("monitoring workspace cycle failed", {
          workspaceKey,
          error: safeError(error),
        });
      }
    }
  } catch (error) {
    logger.warn("monitoring scheduler tick failed", { error: safeError(error) });
  }
}

export function startMonitoringScheduler() {
  if (!env.monitoring.enabled || schedulerState.intervalTimer) return schedulerState;
  schedulerState.startedAt = new Date().toISOString();
  schedulerState.initialTimer = setTimeout(() => {
    void schedulerTick();
  }, Math.max(env.monitoring.initialDelaySeconds, 0) * 1000);
  schedulerState.initialTimer.unref?.();
  schedulerState.intervalTimer = setInterval(() => {
    void schedulerTick();
  }, 60_000);
  schedulerState.intervalTimer.unref?.();
  logger.info("monitoring scheduler started", {
    intervalMinutes: env.monitoring.intervalMinutes,
    initialDelaySeconds: env.monitoring.initialDelaySeconds,
    maxTokens: env.monitoring.maxTokens,
  });
  return schedulerState;
}

export function stopMonitoringScheduler() {
  if (schedulerState.initialTimer) clearTimeout(schedulerState.initialTimer);
  if (schedulerState.intervalTimer) clearInterval(schedulerState.intervalTimer);
  schedulerState.initialTimer = null;
  schedulerState.intervalTimer = null;
}

export async function getMonitoringRuns(limit = 10, { workspaceKey = env.workspaceKey } = {}) {
  return listMonitoringRuns({ limit, workspaceKey });
}
