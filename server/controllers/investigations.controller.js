import { asyncHandler } from "../utils/httpError.js";
import { sendData } from "../utils/response.js";
import { investigate } from "../services/investigation.service.js";
import { listInvestigations, latestInvestigation } from "../services/supabase.service.js";

export const create = asyncHandler(async (req, res) => {
  const { query } = req.body;
  const { report, storage } = await investigate(query, {
    persist: true,
    workspaceKey: req.workspaceKey,
  });
  return sendData(res, req, report, {
    query,
    storage,
    provider: report.provider,
    partial: report.provider.partial,
    stale: report.provider.stale,
  });
});

export const list = asyncHandler(async (req, res) => {
  const { limit } = req.validatedQuery;
  const rows = await listInvestigations({ limit, workspaceKey: req.workspaceKey });
  return sendData(res, req, rows, { count: rows.length });
});

export const showStored = asyncHandler(async (req, res) => {
  const row = await latestInvestigation(req.params.id, req.workspaceKey);
  return sendData(res, req, row?.snapshot || null, {
    stored: Boolean(row),
    storedAt: row?.createdAt || null,
  });
});
