import { Router } from "express";
import { validateRequest } from "../middleware/validate.js";
import { quoteLimiter } from "../middleware/rateLimit.js";
import {
  idsQuerySchema,
  tokenIdParamsSchema,
  watchlistItemSchema,
} from "../schemas/requests.js";
import * as watchlist from "../controllers/watchlist.controller.js";

const router = Router();

router.get(
  "/quotes",
  quoteLimiter,
  validateRequest(idsQuerySchema, "query"),
  watchlist.quotes,
);

router.get("/", watchlist.list);
router.post("/", validateRequest(watchlistItemSchema, "body"), watchlist.add);
router.delete("/:tokenId", validateRequest(tokenIdParamsSchema, "params"), watchlist.remove);

export default router;
