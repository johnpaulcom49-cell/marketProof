import { Router } from "express";
import { validateRequest } from "../middleware/validate.js";
import {
  ohlcvParamsSchema,
  ohlcvQuerySchema,
  poolParamsSchema,
} from "../schemas/requests.js";
import * as pools from "../controllers/pools.controller.js";

const router = Router();

router.get(
  "/:address/ohlcv/:timeframe",
  validateRequest(ohlcvParamsSchema, "params"),
  validateRequest(ohlcvQuerySchema, "query"),
  pools.ohlcv,
);

router.get("/:address", validateRequest(poolParamsSchema, "params"), pools.detail);

export default router;
