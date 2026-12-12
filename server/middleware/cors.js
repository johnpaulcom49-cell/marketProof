import cors from "cors";
import { env } from "../config/env.js";

const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

const allowed = (origin) => {
  if (!origin) return true; // same-origin, curl, server-to-server
  if (env.corsOrigins.includes(origin)) return true;
  if (env.nodeEnv !== "production" && LOCAL.test(origin)) return true;
  return false;
};

export const corsMiddleware = cors({
  origin(origin, callback) {
    if (allowed(origin)) return callback(null, true);
    return callback(null, false);
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-API-Key", "X-Request-Id", "Accept"],
  exposedHeaders: ["X-Request-Id", "X-MarketProof-Version", "X-Data-Mode", "Retry-After"],
  credentials: false,
  maxAge: 600,
});
