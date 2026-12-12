import { Router } from "express";
import { validateRequest } from "../middleware/validate.js";
import { requireScope } from "../middleware/apiKey.js";
import { agentLimiter } from "../middleware/rateLimit.js";
import { agentTokenAskSchema } from "../schemas/requests.js";
import * as agent from "../controllers/agent.controller.js";

const router = Router();

router.get("/status", agent.status);
router.post(
  "/ask",
  agentLimiter,
  requireScope("agent:ask"),
  validateRequest(agentTokenAskSchema, "body"),
  agent.askForToken,
);

export default router;
