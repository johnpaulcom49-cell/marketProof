import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import apiRouter from "./routes/api.js";
import { corsMiddleware } from "./middleware/cors.js";
import { requestContext } from "./middleware/requestContext.js";
import { generalLimiter } from "./middleware/rateLimit.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";

/**
 * Express application factory.
 *
 * Every response below /api/v1 is produced from real provider calls: Solana
 * JSON-RPC for mint accounts and CoinGecko onchain (or GeckoTerminal when no
 * CoinGecko key is configured) for market data. Supabase is optional and the
 * response meta reports whether persistence is Supabase, in-memory, or unavailable.
 */
export function createServer() {
  const app = express();

  app.disable("x-powered-by");
  if (env.trustProxy) app.set("trust proxy", 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );
  app.use(corsMiddleware);
  app.use(express.json({ limit: "32kb" }));
  app.use(requestContext);

  app.use((req, res, next) => {
    res.setHeader("X-Data-Mode", "live");
    res.setHeader("Cache-Control", "no-store");
    next();
  });

  app.use("/api", generalLimiter, apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
