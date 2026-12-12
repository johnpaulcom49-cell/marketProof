import { Router } from "express";
import { validateRequest } from "../middleware/validate.js";
import { requireScope } from "../middleware/apiKey.js";
import { investigationLimiter } from "../middleware/rateLimit.js";
import {
  idsQuerySchema,
  monitoringCheckSchema,
  paginationSchema,
  preferencesSchema,
} from "../schemas/requests.js";
import * as monitoring from "../controllers/monitoring.controller.js";

const router = Router();

router.get("/preferences", monitoring.preferences);
router.put(
  "/preferences",
  requireScope("monitoring:write"),
  validateRequest(preferencesSchema, "body"),
  monitoring.updatePreferences,
);

router.get(
  "/alerts",
  requireScope("monitoring:read"),
  validateRequest(idsQuerySchema, "query"),
  monitoring.alerts,
);
router.get("/runs", requireScope("monitoring:read"), validateRequest(paginationSchema, "query"), monitoring.runs);
router.post(
  "/check",
  investigationLimiter,
  requireScope("monitoring:write"),
  validateRequest(monitoringCheckSchema, "body"),
  monitoring.check,
);
router.get("/status", monitoring.status);

export default router;
