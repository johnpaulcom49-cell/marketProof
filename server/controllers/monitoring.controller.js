import { asyncHandler, HttpError } from "../utils/httpError.js";
import { sendData } from "../utils/response.js";
import { env } from "../config/env.js";
import { getPreferences, savePreferences, persistenceStatus } from "../services/supabase.service.js";
import { integrationStatusWithPersistence } from "../services/integrationStatus.service.js";
import {
  getAllMonitoringAlerts,
  getMonitoringRuns,
  getMonitoringStatus,
  runMonitoringCycle,
} from "../services/monitoring.service.js";

export const preferences = asyncHandler(async (req, res) => {
  const prefs = await getPreferences(req.workspaceKey);
  return sendData(res, req, prefs);
});

export const updatePreferences = asyncHandler(async (req, res) => {
  const current = await getPreferences(req.workspaceKey);
  const next = await savePreferences({ ...current, ...req.body }, req.workspaceKey);
  return sendData(res, req, next);
});

export const alerts = asyncHandler(async (req, res) => {
  const ids = req.validatedQuery.ids
    ? req.validatedQuery.ids.split(",").map((item) => item.trim()).filter(Boolean)
    : [];
  const result = await getAllMonitoringAlerts(ids, { workspaceKey: req.workspaceKey });
  return sendData(res, req, result.alerts, {
    checked: result.checked,
    changeAlerts: result.changeAlerts?.length || 0,
    findingAlerts: result.findingAlerts?.length || 0,
    preferences: result.preferences,
  });
});

export const check = asyncHandler(async (req, res) => {
  const ids = req.body.ids || [];
  const result = await runMonitoringCycle({
    trigger: req.apiKey ? "api" : "manual",
    tokenIds: ids.length ? ids : null,
    workspaceKey: req.workspaceKey,
  });
  if (result.skipped) {
    throw new HttpError(409, "monitoring_already_running", "A monitoring cycle is already running", {
      status: result.status,
    });
  }
  return sendData(res, req, result);
});

export const runs = asyncHandler(async (req, res) => {
  const rows = await getMonitoringRuns(req.validatedQuery.limit, {
    workspaceKey: req.workspaceKey,
  });
  return sendData(res, req, rows, { count: rows.length });
});

export const status = asyncHandler(async (req, res) => {
  const monitoring = await getMonitoringStatus({ workspaceKey: req.workspaceKey });
  const persistence = persistenceStatus();
  return sendData(res, req, {
    ...monitoring,
    integrations: integrationStatusWithPersistence(persistence),
    persistence,
    rateLimits: env.rateLimit,
    authenticationRequired: env.requireApiKey,
    apiKeyRequired: env.requireApiKey,
  });
});
