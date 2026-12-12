import { randomUUID } from "node:crypto";
import { logger } from "../utils/logger.js";

const SAFE_ID = /^[A-Za-z0-9._:-]{8,128}$/;

/**
 * Attach a request id and emit one structured access log line.
 * Query strings, bodies and headers are deliberately excluded.
 */
export function requestContext(req, res, next) {
  const supplied = req.get("x-request-id");
  req.id = supplied && SAFE_ID.test(supplied) ? supplied : randomUUID();
  res.setHeader("X-Request-Id", req.id);
  res.setHeader("X-MarketProof-Version", "0.2.0");

  const started = Date.now();
  res.on("finish", () => {
    logger.info("request", {
      requestId: req.id,
      method: req.method,
      path: req.originalUrl.split("?")[0],
      status: res.statusCode,
      durationMs: Date.now() - started,
    });
  });

  next();
}
