import { Router } from "express";
import { validateRequest } from "../middleware/validate.js";
import { requireApiKey } from "../middleware/apiKey.js";
import { developerLimiter } from "../middleware/rateLimit.js";
import { apiKeySchema } from "../schemas/requests.js";
import * as developer from "../controllers/developer.controller.js";

const router = Router();

router.get("/", developer.overview);

router.get("/usage", requireApiKey({ adminOnly: true }), developer.usage);
router.get("/keys", requireApiKey({ adminOnly: true }), developer.keys);
router.post(
  "/keys",
  developerLimiter,
  requireApiKey({ adminOnly: true }),
  validateRequest(apiKeySchema, "body"),
  developer.createKey,
);
router.delete("/keys/:id", requireApiKey({ adminOnly: true }), developer.revokeKey);

export default router;
