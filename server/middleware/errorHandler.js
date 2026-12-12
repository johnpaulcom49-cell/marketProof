import { HttpError } from "../utils/httpError.js";
import { logger, safeError } from "../utils/logger.js";
import { env } from "../config/env.js";

const meta = (req) => ({
  mode: "live",
  requestId: req.id,
  generatedAt: new Date().toISOString(),
});

// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return;

  if (error instanceof HttpError) {
    if (error.retryAfter) res.setHeader("Retry-After", String(Math.max(1, Math.ceil(error.retryAfter))));
    const details =
      error.retryAfter && (error.details == null || typeof error.details === "object")
        ? { ...(Array.isArray(error.details) ? {} : error.details), retryAfter: error.retryAfter }
        : error.details;
    return res.status(error.status).json({
      error: error.expose ? error.message : "Request failed",
      code: error.code,
      details,
      meta: meta(req),
    });
  }

  // Body-parser errors and validation failures that were not wrapped.
  if (error?.type === "entity.parse.failed") {
    return res.status(400).json({
      error: "Request body is not valid JSON",
      code: "invalid_json",
      meta: meta(req),
    });
  }
  if (error?.type === "entity.too.large") {
    return res.status(413).json({
      error: "Request body is too large",
      code: "payload_too_large",
      meta: meta(req),
    });
  }

  logger.error("unhandled request error", {
    requestId: req.id,
    method: req.method,
    path: req.originalUrl.split("?")[0],
    error: safeError(error),
    stack: env.nodeEnv === "production" ? undefined : error?.stack?.split("\n").slice(0, 6),
  });

  return res.status(500).json({
    error: "Internal server error",
    code: "internal_error",
    meta: meta(req),
  });
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: "Route not found",
    code: "route_not_found",
    meta: meta(req),
  });
}
