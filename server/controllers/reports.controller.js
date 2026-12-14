import { asyncHandler } from "../utils/httpError.js";
import { sendData } from "../utils/response.js";
import { getReport } from "../services/investigation.service.js";
import { latestInvestigations } from "../services/supabase.service.js";

/** Latest verified report for a token. Runs a fresh investigation (cached). */
export const show = asyncHandler(async (req, res) => {
  const { report, storage } = await getReport(req.params.id, {
    persist: true,
    workspaceKey: req.workspaceKey,
  });
  return sendData(res, req, report, {
    storage,
    provider: report.provider,
    partial: report.provider.partial,
    stale: report.provider.stale,
  });
});

export const list = asyncHandler(async (req, res) => {
  const { limit } = req.validatedQuery;
  const rows = await latestInvestigations({ limit, workspaceKey: req.workspaceKey });
  return sendData(
    res,
    req,
    rows.map((row) => row.snapshot),
    { count: rows.length },
  );
});
