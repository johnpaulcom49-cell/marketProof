import { asyncHandler } from "../utils/httpError.js";
import { sendData } from "../utils/response.js";
import { getReport } from "../services/investigation.service.js";
import { agentStatus, askReportAgent } from "../services/agent.service.js";

export const status = asyncHandler(async (req, res) => {
  return sendData(res, req, {
    ...agentStatus(),
    evidenceOnly: true,
    replacesVerification: false,
  });
});

export const askForReport = asyncHandler(async (req, res) => {
  const { report, storage } = await getReport(req.params.id, {
    persist: true,
    workspaceKey: req.workspaceKey,
  });
  const answer = await askReportAgent(report, {
    question: req.body.question,
    history: req.body.history || [],
  });
  return sendData(res, req, answer, {
    tokenId: report.id,
    storage,
    agent: agentStatus(),
    evidenceCollectedAt: report.generatedAt,
  });
});

export const askForToken = asyncHandler(async (req, res) => {
  const query = req.body.query || req.body.tokenId;
  const { report, storage } = await getReport(query, {
    persist: true,
    workspaceKey: req.workspaceKey,
  });
  const answer = await askReportAgent(report, {
    question: req.body.question,
    history: req.body.history || [],
  });
  return sendData(res, req, answer, {
    tokenId: report.id,
    storage,
    agent: agentStatus(),
    evidenceCollectedAt: report.generatedAt,
  });
});
