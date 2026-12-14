import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { env } from "../config/env.js";
import { HttpError } from "../utils/httpError.js";
import { logger, safeError } from "../utils/logger.js";

/**
 * Persistence layer.
 *
 * Supabase is used when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are configured.
 * The service-role key never leaves the server. When Supabase is not configured
 * the same interface is backed by a bounded in-memory store. A configured but
 * unavailable Supabase instance is an error, never a successful memory fallback.
 */
const MEMORY_LIMIT = 500;

const memory = {
  investigations: [],
  watchlist: [],
  preferences: [],
  profiles: [],
  apiKeys: [],
  monitoringRuns: [],
  monitoringAlerts: [],
};

let client = null;
let clientError = null;

function persistenceFailure(operation, error, partialWrite = false) {
  logger.error(`Supabase ${operation} failed`, { error: safeError(error) });
  return new HttpError(
    503,
    "persistence_unavailable",
    "Supabase persistence is temporarily unavailable",
    { operation, ...(partialWrite ? { partialWrite: true } : {}) },
  );
}

function getClient() {
  if (!env.supabase.enabled) return null;
  if (client) return client;
  if (clientError) {
    throw new HttpError(
      503,
      "persistence_unavailable",
      "Supabase persistence is temporarily unavailable",
      { operation: "client initialization" },
    );
  }
  try {
    client = createClient(env.supabase.url, env.supabase.serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { "X-Client-Info": "marketproof-api" } },
    });
    return client;
  } catch (error) {
    clientError = error;
    logger.error("Supabase client initialization failed", { error: safeError(error) });
    throw new HttpError(
      503,
      "persistence_unavailable",
      "Supabase persistence is temporarily unavailable",
      { operation: "client initialization" },
    );
  }
}

export function persistenceStatus() {
  if (!env.supabase.enabled) {
    return {
      mode: "memory",
      configured: false,
      detail: "Persistence is in-process memory; set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to enable Supabase",
    };
  }
  try {
    getClient();
    return {
      mode: "supabase",
      configured: true,
      detail: "Profiles, investigations, findings, watchlists and monitoring preferences are stored in Supabase",
    };
  } catch {
    return {
      mode: "unavailable",
      configured: true,
      detail: "Supabase is configured but unavailable; persistence requests will fail until it recovers",
    };
  }
}

const normalizePreferences = (row = {}) => ({
  stalePriceAlertMins: Number(row.stale_price_alert_mins ?? row.stalePriceAlertMins ?? 15),
  spreadAlertPct: Number(row.spread_alert_pct ?? row.spreadAlertPct ?? 1),
  monitoringEnabled: row.monitoring_enabled ?? row.monitoringEnabled ?? true,
  pollingIntervalMinutes: Number(row.polling_interval_minutes ?? row.pollingIntervalMinutes ?? 15),
  priceChangeAlertPct: Number(row.price_change_alert_pct ?? row.priceChangeAlertPct ?? 5),
  liquidityDecreaseAlertPct: Number(
    row.liquidity_decrease_alert_pct ?? row.liquidityDecreaseAlertPct ?? 20,
  ),
  volumeChangeAlertPct: Number(row.volume_change_alert_pct ?? row.volumeChangeAlertPct ?? 100),
  emailAlerts: row.email_alerts ?? row.emailAlerts ?? true,
  weeklyDigest: row.weekly_digest ?? row.weeklyDigest ?? false,
  updatedAt: row.updated_at ?? row.updatedAt ?? null,
});

const normalizeMonitoringRunRow = (row) =>
  row
    ? {
        id: row.id,
        workspaceKey: row.workspace_key ?? row.workspaceKey ?? null,
        trigger: row.trigger,
        status: row.status,
        startedAt: row.started_at ?? row.startedAt ?? null,
        finishedAt: row.finished_at ?? row.finishedAt ?? null,
        checkedCount: row.checked_count ?? row.checkedCount ?? 0,
        failedCount: row.failed_count ?? row.failedCount ?? 0,
        alertCount: row.alert_count ?? row.alertCount ?? 0,
        tokenIds: row.token_ids ?? row.tokenIds ?? [],
        details: row.details ?? null,
        createdAt: row.created_at ?? row.createdAt ?? null,
      }
    : null;

const normalizeMonitoringAlertRow = (row) =>
  row
    ? {
        id: row.id,
        workspaceKey: row.workspace_key ?? row.workspaceKey ?? null,
        tokenId: row.token_id ?? row.tokenId,
        mint: row.mint ?? null,
        symbol: row.symbol ?? null,
        name: row.name ?? null,
        severity: row.severity,
        kind: row.kind ?? "change",
        title: row.title,
        detail: row.detail,
        previousValue: row.previous_value ?? row.previousValue ?? null,
        currentValue: row.current_value ?? row.currentValue ?? null,
        changePct: row.change_pct ?? row.changePct ?? null,
        evidence: row.evidence ?? null,
        previousGeneratedAt: row.previous_generated_at ?? row.previousGeneratedAt ?? null,
        currentGeneratedAt: row.current_generated_at ?? row.currentGeneratedAt ?? null,
        createdAt: row.created_at ?? row.createdAt ?? null,
        time:
          row.time ||
          (row.created_at || row.createdAt
            ? `${Math.max(0, Math.round((Date.now() - new Date(row.created_at || row.createdAt).getTime()) / 60_000))}m ago`
            : "unknown"),
      }
    : null;

const normalizeProfileRow = (row) =>
  row
    ? {
        id: row.id,
        workspaceKey: row.workspace_key,
        displayName: row.display_name ?? null,
        email: row.email ?? null,
        role: row.role ?? null,
        createdAt: row.created_at ?? null,
        updatedAt: row.updated_at ?? null,
      }
    : null;

const normalizeInvestigationRow = (row) =>
  row
    ? {
        id: row.id,
        workspaceKey: row.workspace_key,
        tokenId: row.token_id,
        mint: row.mint,
        symbol: row.symbol,
        name: row.name,
        query: row.query,
        score: row.score,
        confidence: row.confidence,
        verdict: row.verdict,
        provider: row.provider,
        snapshot: row.snapshot,
        createdAt: row.created_at,
      }
    : null;

const normalizeWatchRow = (row) =>
  row
    ? {
        id: row.id,
        tokenId: row.token_id,
        mint: row.mint,
        symbol: row.symbol,
        name: row.name,
        createdAt: row.created_at ?? null,
      }
    : null;

/* ------------------------------------------------------------------ */
/* Profiles                                                            */
/* ------------------------------------------------------------------ */

export async function getProfile(workspaceKey = env.workspaceKey) {
  const supabase = getClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("workspace_key", workspaceKey)
        .maybeSingle();
      if (error) throw error;
      return normalizeProfileRow(data);
    } catch (error) {
      throw persistenceFailure("profile read", error);
    }
  }
  return memory.profiles.find((profile) => profile.workspaceKey === workspaceKey) || null;
}

export async function upsertProfile(patch = {}, workspaceKey = env.workspaceKey) {
  const existing = await getProfile(workspaceKey);
  const payload = {
    workspace_key: workspaceKey,
    display_name: patch.displayName ?? patch.name ?? existing?.displayName ?? null,
    email: patch.email ?? existing?.email ?? null,
    role: patch.role ?? existing?.role ?? null,
    updated_at: new Date().toISOString(),
  };

  const supabase = getClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .upsert(payload, { onConflict: "workspace_key" })
        .select("*")
        .single();
      if (error) throw error;
      return normalizeProfileRow(data);
    } catch (error) {
      throw persistenceFailure("profile write", error);
    }
  }

  const record = {
    id: memory.profiles.find((profile) => profile.workspaceKey === workspaceKey)?.id || randomUUID(),
    workspaceKey,
    displayName: payload.display_name,
    email: payload.email,
    role: payload.role,
    updatedAt: payload.updated_at,
  };
  const index = memory.profiles.findIndex((profile) => profile.workspaceKey === workspaceKey);
  if (index < 0) memory.profiles.push(record);
  else memory.profiles[index] = record;
  return record;
}

/* ------------------------------------------------------------------ */
/* Investigations                                                      */
/* ------------------------------------------------------------------ */

export async function saveInvestigation(report, { query, workspaceKey = env.workspaceKey } = {}) {
  const createdAt = new Date().toISOString();
  const record = {
    id: randomUUID(),
    workspaceKey,
    tokenId: report.id,
    mint: report.mint,
    symbol: report.symbol,
    name: report.name,
    query: query ?? report.query ?? null,
    score: report.score,
    confidence: report.confidence,
    verdict: report.verdict,
    provider: report.provider?.onchain ?? null,
    snapshot: report,
    createdAt,
  };

  const supabase = getClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("investigations")
        .insert({
          workspace_key: workspaceKey,
          token_id: report.id,
          mint: report.mint,
          symbol: report.symbol,
          name: report.name,
          query: record.query,
          score: report.score,
          confidence: report.confidence,
          verdict: report.verdict,
          provider: record.provider,
          snapshot: report,
          created_at: createdAt,
        })
        .select("*")
        .single();
      if (error) throw error;

      const findings = (report.checks || []).map((check) => ({
        investigation_id: data.id,
        name: check.name,
        status: check.status,
        source: check.source,
        observed: check.observed,
        expected: check.expected,
        recorded_at: createdAt,
      }));
      if (findings.length) {
        const { error: findingError } = await supabase
          .from("verification_findings")
          .insert(findings);
        if (findingError) {
          throw persistenceFailure("verification findings write", findingError, true);
        }
      }
      return normalizeInvestigationRow(data);
    } catch (error) {
      if (error instanceof HttpError && error.code === "persistence_unavailable") throw error;
      throw persistenceFailure("investigation write", error);
    }
  }

  memory.investigations.unshift(record);
  if (memory.investigations.length > MEMORY_LIMIT) {
    memory.investigations.length = MEMORY_LIMIT;
  }
  return record;
}

export async function listInvestigations({
  limit = 10,
  workspaceKey = env.workspaceKey,
} = {}) {
  const supabase = getClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("investigations")
        .select("*")
        .eq("workspace_key", workspaceKey)
        .order("created_at", { ascending: false })
        .limit(Math.min(Math.max(limit, 1), 50));
      if (error) throw error;
      return (data || []).map(normalizeInvestigationRow);
    } catch (error) {
      throw persistenceFailure("investigation list", error);
    }
  }
  return memory.investigations
    .filter((row) => row.workspaceKey === workspaceKey)
    .slice(0, Math.min(Math.max(limit, 1), 50));
}

export async function latestInvestigations({
  limit = 5,
  workspaceKey = env.workspaceKey,
} = {}) {
  const rows = await listInvestigations({ limit: 50, workspaceKey });
  const seen = new Set();
  const latest = [];
  for (const row of rows) {
    if (seen.has(row.tokenId)) continue;
    seen.add(row.tokenId);
    latest.push(row);
    if (latest.length >= limit) break;
  }
  return latest;
}

export async function latestInvestigation(tokenId, workspaceKey = env.workspaceKey) {
  const supabase = getClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("investigations")
        .select("*")
        .eq("workspace_key", workspaceKey)
        .eq("token_id", tokenId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return normalizeInvestigationRow(data);
    } catch (error) {
      throw persistenceFailure("latest investigation read", error);
    }
  }
  return (
    memory.investigations.find(
      (row) => row.workspaceKey === workspaceKey && row.tokenId === tokenId,
    ) || null
  );
}

/* ------------------------------------------------------------------ */
/* Watchlist                                                           */
/* ------------------------------------------------------------------ */

export async function listWatchlist(workspaceKey = env.workspaceKey) {
  const supabase = getClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("token_watchlists")
        .select("*")
        .eq("workspace_key", workspaceKey)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data || []).map(normalizeWatchRow);
    } catch (error) {
      throw persistenceFailure("watchlist read", error);
    }
  }
  return memory.watchlist.filter((row) => row.workspaceKey === workspaceKey);
}

export async function listWorkspaceKeys(limit = 1000) {
  const parsedLimit = Number(limit);
  const bounded = Number.isFinite(parsedLimit)
    ? Math.min(Math.max(Math.trunc(parsedLimit), 1), 1000)
    : 1000;
  const supabase = getClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("token_watchlists")
        .select("workspace_key")
        .order("workspace_key", { ascending: true })
        .limit(bounded);
      if (error) throw error;
      return [...new Set((data || []).map((row) => row.workspace_key).filter(Boolean))];
    } catch (error) {
      throw persistenceFailure("monitoring workspace list", error);
    }
  }
  return [
    ...new Set(
      memory.watchlist
        .map((row) => row.workspaceKey)
        .filter(Boolean),
    ),
  ].slice(0, bounded);
}

export async function upsertWatchlistItem(token, workspaceKey = env.workspaceKey) {
  const payload = {
    workspace_key: workspaceKey,
    token_id: token.tokenId || token.id,
    mint: token.mint,
    symbol: token.symbol ?? null,
    name: token.name ?? null,
  };

  const supabase = getClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("token_watchlists")
        .upsert(payload, { onConflict: "workspace_key,token_id" })
        .select("*")
        .single();
      if (error) throw error;
      return normalizeWatchRow(data);
    } catch (error) {
      throw persistenceFailure("watchlist write", error);
    }
  }

  const existing = memory.watchlist.find(
    (row) => row.workspaceKey === workspaceKey && row.tokenId === payload.token_id,
  );
  if (existing) return existing;
  const record = {
    id: randomUUID(),
    workspaceKey,
    tokenId: payload.token_id,
    mint: payload.mint,
    symbol: payload.symbol,
    name: payload.name,
    createdAt: new Date().toISOString(),
  };
  memory.watchlist.push(record);
  return record;
}

export async function removeWatchlistItem(tokenId, workspaceKey = env.workspaceKey) {
  const supabase = getClient();
  if (supabase) {
    try {
      const { error } = await supabase
        .from("token_watchlists")
        .delete()
        .eq("workspace_key", workspaceKey)
        .eq("token_id", tokenId);
      if (error) throw error;
      return { removed: true };
    } catch (error) {
      throw persistenceFailure("watchlist delete", error);
    }
  }
  memory.watchlist = memory.watchlist.filter(
    (row) => !(row.workspaceKey === workspaceKey && row.tokenId === tokenId),
  );
  return { removed: true };
}

/* ------------------------------------------------------------------ */
/* Monitoring preferences                                              */
/* ------------------------------------------------------------------ */

export async function getPreferences(workspaceKey = env.workspaceKey) {
  const supabase = getClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("monitoring_preferences")
        .select("*")
        .eq("workspace_key", workspaceKey)
        .maybeSingle();
      if (error) throw error;
      if (data) return normalizePreferences(data);
    } catch (error) {
      throw persistenceFailure("monitoring preferences read", error);
    }
  }
  const preferences = memory.preferences.find((item) => item.workspace_key === workspaceKey);
  return normalizePreferences(preferences || {});
}

export async function savePreferences(patch = {}, workspaceKey = env.workspaceKey) {
  const existing = await getPreferences(workspaceKey);
  const payload = {
    workspace_key: workspaceKey,
    stale_price_alert_mins: patch.stalePriceAlertMins ?? existing?.stalePriceAlertMins ?? 15,
    spread_alert_pct: patch.spreadAlertPct ?? existing?.spreadAlertPct ?? 1,
    monitoring_enabled: patch.monitoringEnabled ?? existing?.monitoringEnabled ?? true,
    polling_interval_minutes: patch.pollingIntervalMinutes ?? existing?.pollingIntervalMinutes ?? 15,
    price_change_alert_pct: patch.priceChangeAlertPct ?? existing?.priceChangeAlertPct ?? 5,
    liquidity_decrease_alert_pct:
      patch.liquidityDecreaseAlertPct ?? existing?.liquidityDecreaseAlertPct ?? 20,
    volume_change_alert_pct: patch.volumeChangeAlertPct ?? existing?.volumeChangeAlertPct ?? 100,
    email_alerts: patch.emailAlerts ?? existing?.emailAlerts ?? true,
    weekly_digest: patch.weeklyDigest ?? existing?.weeklyDigest ?? false,
    updated_at: new Date().toISOString(),
  };

  const supabase = getClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("monitoring_preferences")
        .upsert(payload, { onConflict: "workspace_key" })
        .select("*")
        .single();
      if (error) throw error;
      return normalizePreferences(data);
    } catch (error) {
      throw persistenceFailure("monitoring preferences write", error);
    }
  }

  const memoryRecord = {
    ...payload,
    updated_at: payload.updated_at,
  };
  const index = memory.preferences.findIndex((item) => item.workspace_key === workspaceKey);
  if (index < 0) memory.preferences.push(memoryRecord);
  else memory.preferences[index] = memoryRecord;
  return normalizePreferences(memoryRecord);
}

/* ------------------------------------------------------------------ */
/* Developer API keys                                                  */
/* ------------------------------------------------------------------ */

const hashKey = (value) => createHash("sha256").update(value).digest("hex");

const normalizeKeyRow = (row) =>
  row
    ? {
        id: row.id,
        workspaceKey: row.workspace_key ?? row.workspaceKey ?? null,
        label: row.label,
        prefix: row.key_prefix ?? row.prefix ?? null,
        scopes: row.scopes || [],
        lastUsedAt: row.last_used_at ?? row.lastUsedAt ?? null,
        revokedAt: row.revoked_at ?? row.revokedAt ?? null,
        createdAt: row.created_at ?? row.createdAt ?? null,
      }
    : null;

const safeEqual = (a, b) => {
  if (!a || !b) return false;
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && timingSafeEqual(left, right);
};

export async function createApiKey(
  { label = "Developer key", scopes = ["reports:read"], workspaceKey = env.workspaceKey } = {},
) {
  const raw = `mp_${randomBytes(24).toString("base64url")}`;
  const record = {
    id: randomUUID(),
    workspaceKey,
    label,
    keyHash: hashKey(raw),
    prefix: `${raw.slice(0, 10)}…`,
    scopes,
    createdAt: new Date().toISOString(),
    lastUsedAt: null,
    revokedAt: null,
  };

  const supabase = getClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("developer_api_keys")
        .insert({
          workspace_key: workspaceKey,
          label: record.label,
          key_hash: record.keyHash,
          key_prefix: record.prefix,
          scopes: record.scopes,
          created_at: record.createdAt,
        })
        .select("*")
        .single();
      if (error) throw error;
      return { key: raw, record: normalizeKeyRow(data) };
    } catch (error) {
      throw persistenceFailure("developer API key write", error);
    }
  }

  memory.apiKeys.push(record);
  return {
    key: raw,
    record: {
      id: record.id,
      label: record.label,
      prefix: record.prefix,
      scopes: record.scopes,
      createdAt: record.createdAt,
      lastUsedAt: null,
      revokedAt: null,
    },
  };
}

export async function listApiKeys(workspaceKey = env.workspaceKey) {
  const supabase = getClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("developer_api_keys")
        .select("*")
        .eq("workspace_key", workspaceKey)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []).map(normalizeKeyRow);
    } catch (error) {
      throw persistenceFailure("developer API key list", error);
    }
  }
  return memory.apiKeys
    .filter((row) => row.workspaceKey === workspaceKey)
    .map(normalizeKeyRow);
}

export async function revokeApiKey(id, workspaceKey = env.workspaceKey) {
  const revokedAt = new Date().toISOString();
  const supabase = getClient();
  if (supabase) {
    try {
      const { error } = await supabase
        .from("developer_api_keys")
        .update({ revoked_at: revokedAt })
        .eq("workspace_key", workspaceKey)
        .eq("id", id);
      if (error) throw error;
      return { revoked: true, id };
    } catch (error) {
      throw persistenceFailure("developer API key revocation", error);
    }
  }
  const record = memory.apiKeys.find(
    (row) => row.workspaceKey === workspaceKey && row.id === id,
  );
  if (record) record.revokedAt = revokedAt;
  return { revoked: Boolean(record), id };
}

export async function verifyApiKey(raw, workspaceKey = env.workspaceKey) {
  if (!raw) return null;
  if (env.developerApiKey && safeEqual(raw, env.developerApiKey)) {
    return {
      id: "env",
      workspaceKey,
      label: "Environment key",
      scopes: ["*"],
      source: "env",
    };
  }
  const keyHash = hashKey(raw);
  const supabase = getClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("developer_api_keys")
        .select("*")
        .eq("workspace_key", workspaceKey)
        .eq("key_hash", keyHash)
        .is("revoked_at", null)
        .maybeSingle();
      if (error) throw error;
      if (data) return { ...normalizeKeyRow(data), source: "database" };
    } catch (error) {
      throw persistenceFailure("developer API key verification", error);
    }
  }
  const record = memory.apiKeys.find(
    (row) =>
      row.workspaceKey === workspaceKey && row.keyHash === keyHash && !row.revokedAt,
  );
  return record ? { ...normalizeKeyRow(record), source: "memory" } : null;
}

export async function verifySupabaseUser(accessToken) {
  if (!accessToken || !env.supabase.enabled) return null;
  const supabase = getClient();
  try {
    const { data, error } = await supabase.auth.getUser(accessToken);
    if (error) {
      if ([400, 401, 403].includes(error.status)) return null;
      logger.error("Supabase user verification failed", { error: safeError(error) });
      throw new HttpError(
        503,
        "authentication_unavailable",
        "Authentication provider is temporarily unavailable",
      );
    }
    return data.user || null;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    logger.error("Supabase user verification failed", { error: safeError(error) });
    throw new HttpError(
      503,
      "authentication_unavailable",
      "Authentication provider is temporarily unavailable",
    );
  }
}

/* ------------------------------------------------------------------ */
/* Monitoring runs & change alerts                                     */
/* ------------------------------------------------------------------ */

const clampLimit = (limit, fallback = 50) => {
  const parsed = Number(limit);
  return Number.isFinite(parsed) ? Math.min(Math.max(Math.trunc(parsed), 1), 200) : fallback;
};

export async function saveMonitoringRun(run = {}, workspaceKey = env.workspaceKey) {
  const record = {
    id: randomUUID(),
    workspaceKey,
    trigger: run.trigger || "schedule",
    status: run.status || "completed",
    startedAt: run.startedAt || new Date().toISOString(),
    finishedAt: run.finishedAt || new Date().toISOString(),
    checkedCount: run.checkedCount ?? 0,
    failedCount: run.failedCount ?? 0,
    alertCount: run.alertCount ?? 0,
    tokenIds: run.tokenIds || [],
    details: run.details || null,
    createdAt: run.startedAt || new Date().toISOString(),
  };
  const supabase = getClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("monitoring_runs")
        .insert({
          workspace_key: workspaceKey,
          trigger: record.trigger,
          status: record.status,
          started_at: record.startedAt,
          finished_at: record.finishedAt,
          checked_count: record.checkedCount,
          failed_count: record.failedCount,
          alert_count: record.alertCount,
          token_ids: record.tokenIds,
          details: record.details,
        })
        .select("*")
        .single();
      if (error) throw error;
      return normalizeMonitoringRunRow(data);
    } catch (error) {
      throw persistenceFailure("monitoring run write", error);
    }
  }
  memory.monitoringRuns.unshift(record);
  if (memory.monitoringRuns.length > MEMORY_LIMIT) memory.monitoringRuns.length = MEMORY_LIMIT;
  return record;
}

export async function listMonitoringRuns({ limit = 10, workspaceKey = env.workspaceKey } = {}) {
  const bounded = clampLimit(limit, 10);
  const supabase = getClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("monitoring_runs")
        .select("*")
        .eq("workspace_key", workspaceKey)
        .order("started_at", { ascending: false })
        .limit(bounded);
      if (error) throw error;
      return (data || []).map(normalizeMonitoringRunRow);
    } catch (error) {
      throw persistenceFailure("monitoring run list", error);
    }
  }
  return memory.monitoringRuns
    .filter((row) => row.workspaceKey === workspaceKey)
    .slice(0, bounded);
}

export async function saveMonitoringAlert(alert = {}, workspaceKey = env.workspaceKey) {
  const createdAt = alert.createdAt || alert.currentGeneratedAt || new Date().toISOString();
  const record = {
    id: randomUUID(),
    workspaceKey,
    tokenId: alert.tokenId,
    mint: alert.mint || null,
    symbol: alert.symbol || null,
    name: alert.name || null,
    severity: alert.severity || "medium",
    kind: alert.kind || "change",
    title: alert.title,
    detail: alert.detail,
    previousValue: alert.previousValue ?? null,
    currentValue: alert.currentValue ?? null,
    changePct: alert.changePct ?? null,
    evidence: alert.evidence || null,
    previousGeneratedAt: alert.previousGeneratedAt || null,
    currentGeneratedAt: alert.currentGeneratedAt || null,
    createdAt,
    time: alert.time || "0m ago",
  };
  const supabase = getClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("monitoring_alerts")
        .insert({
          workspace_key: workspaceKey,
          token_id: record.tokenId,
          mint: record.mint,
          symbol: record.symbol,
          name: record.name,
          severity: record.severity,
          kind: record.kind,
          title: record.title,
          detail: record.detail,
          previous_value: record.previousValue,
          current_value: record.currentValue,
          change_pct: record.changePct,
          evidence: record.evidence,
          previous_generated_at: record.previousGeneratedAt,
          current_generated_at: record.currentGeneratedAt,
          created_at: createdAt,
        })
        .select("*")
        .single();
      if (error) throw error;
      return normalizeMonitoringAlertRow(data);
    } catch (error) {
      throw persistenceFailure("monitoring alert write", error);
    }
  }
  memory.monitoringAlerts.unshift(record);
  if (memory.monitoringAlerts.length > MEMORY_LIMIT) memory.monitoringAlerts.length = MEMORY_LIMIT;
  return record;
}

export async function listMonitoringAlerts({
  tokenIds = [],
  limit = 50,
  workspaceKey = env.workspaceKey,
} = {}) {
  const bounded = clampLimit(limit, 50);
  const supabase = getClient();
  if (supabase) {
    try {
      let query = supabase
        .from("monitoring_alerts")
        .select("*")
        .eq("workspace_key", workspaceKey)
        .order("created_at", { ascending: false })
        .limit(bounded);
      if (tokenIds.length) query = query.in("token_id", tokenIds);
      const { data, error } = await query;
      if (error) throw error;
      return (data || []).map(normalizeMonitoringAlertRow);
    } catch (error) {
      throw persistenceFailure("monitoring alert list", error);
    }
  }
  return memory.monitoringAlerts
    .filter(
      (row) =>
        row.workspaceKey === workspaceKey &&
        (!tokenIds.length || tokenIds.includes(row.tokenId)),
    )
    .slice(0, bounded);
}

export function resetMemoryStore() {
  memory.investigations = [];
  memory.watchlist = [];
  memory.preferences = [];
  memory.profiles = [];
  memory.apiKeys = [];
  memory.monitoringRuns = [];
  memory.monitoringAlerts = [];
}
