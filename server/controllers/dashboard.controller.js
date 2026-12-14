import { asyncHandler } from "../utils/httpError.js";
import { sendData } from "../utils/response.js";
import { getDashboard } from "../services/investigation.service.js";

export const dashboard = asyncHandler(async (req, res) => {
  const data = await getDashboard({ workspaceKey: req.workspaceKey });
  return sendData(res, req, data, {
    persistence: data.persistence,
    note: data.note || "Aggregated from persisted investigations.",
  });
});
