import { Router } from "express";
import { validateRequest } from "../middleware/validate.js";
import {
  poolsQuerySchema,
  searchQuerySchema,
  tokenParamsSchema,
} from "../schemas/requests.js";
import * as tokens from "../controllers/tokens.controller.js";

const router = Router();

router.get("/search", validateRequest(searchQuerySchema, "query"), tokens.search);

router.get(
  "/:token/pools",
  validateRequest(tokenParamsSchema, "params"),
  validateRequest(poolsQuerySchema, "query"),
  tokens.pools,
);

router.get("/:token/info", validateRequest(tokenParamsSchema, "params"), tokens.info);

router.get("/:token", validateRequest(tokenParamsSchema, "params"), tokens.detail);

export default router;
