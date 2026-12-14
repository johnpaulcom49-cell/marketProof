import { Router } from "express";
import { optionalApiKey } from "../middleware/apiKey.js";
import * as meta from "../controllers/meta.controller.js";
import tokensRoutes from "./tokens.routes.js";
import poolsRoutes from "./pools.routes.js";
import investigationsRoutes from "./investigations.routes.js";
import reportsRoutes from "./reports.routes.js";
import watchlistRoutes from "./watchlist.routes.js";
import monitoringRoutes from "./monitoring.routes.js";
import agentRoutes from "./agent.routes.js";
import developerRoutes from "./developer.routes.js";
import profileRoutes from "./profile.routes.js";
import dashboardRoutes from "./dashboard.routes.js";

const router = Router();

// Health stays public so process managers and probes do not need a key.
router.get("/health", meta.health);

// In production, browser sessions and scoped developer keys both authenticate requests.
router.use(optionalApiKey);

router.get("/v1/meta", meta.meta);
router.get("/v1/tokens/catalog", meta.catalog);

router.use("/v1/tokens", tokensRoutes);
router.use("/v1/pools", poolsRoutes);
router.use("/v1/investigations", investigationsRoutes);
router.use("/v1/reports", reportsRoutes);
router.use("/v1/watchlist", watchlistRoutes);
router.use("/v1/monitoring", monitoringRoutes);
router.use("/v1/agent", agentRoutes);
router.use("/v1/developer", developerRoutes);
router.use("/v1/profile", profileRoutes);
router.use("/v1/dashboard", dashboardRoutes);

export default router;
