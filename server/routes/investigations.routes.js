import { Router } from "express";
import { validateRequest } from "../middleware/validate.js";
import { investigationLimiter } from "../middleware/rateLimit.js";
import { investigateSchema, paginationSchema } from "../schemas/requests.js";
import * as investigations from "../controllers/investigations.controller.js";

const router = Router();

router.post(
  "/",
  investigationLimiter,
  validateRequest(investigateSchema, "body"),
  investigations.create,
);

router.get("/", validateRequest(paginationSchema, "query"), investigations.list);

router.get("/:id", investigations.showStored);

export default router;
