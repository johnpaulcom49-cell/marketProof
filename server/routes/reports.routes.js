import { Router } from "express";
import { validateRequest } from "../middleware/validate.js";
import { requireScope } from "../middleware/apiKey.js";
import { agentLimiter } from "../middleware/rateLimit.js";
import { agentAskSchema, paginationSchema } from "../schemas/requests.js";
import * as reports from "../controllers/reports.controller.js";
import * as agent from "../controllers/agent.controller.js";

const router = Router();

router.get("/", validateRequest(paginationSchema, "query"), reports.list);
router.post(
  "/:id/agent/ask",
  agentLimiter,
  requireScope("agent:ask"),
  validateRequest(agentAskSchema, "body"),
  agent.askForReport,
);
router.get("/:id", reports.show);

export default router;
