import { rateLimit } from "express-rate-limit";
import { env } from "../config/env.js";

const handler = (req, res) => {
  const retryAfter = Math.ceil((req.rateLimit?.resetTime?.getTime?.() - Date.now()) / 1000);
  res.status(429).json({
    error: "Too many requests. Please retry shortly.",
    code: "client_rate_limited",
    details: { retryAfter: Number.isFinite(retryAfter) ? Math.max(retryAfter, 1) : undefined },
    meta: {
      requestId: req.id,
      generatedAt: new Date().toISOString(),
    },
  });
};

const base = {
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler,
  skip: (req) => req.path === "/health",
};

export const generalLimiter = rateLimit({
  ...base,
  windowMs: env.rateLimit.windowMs,
  limit: env.rateLimit.general,
});

export const investigationLimiter = rateLimit({
  ...base,
  windowMs: env.rateLimit.windowMs,
  limit: env.rateLimit.investigation,
});

export const quoteLimiter = rateLimit({
  ...base,
  windowMs: env.rateLimit.windowMs,
  limit: env.rateLimit.quotes,
});

export const developerLimiter = rateLimit({
  ...base,
  windowMs: env.rateLimit.windowMs,
  limit: Math.max(10, Math.floor(env.rateLimit.general / 4)),
});

export const agentLimiter = rateLimit({
  ...base,
  windowMs: env.rateLimit.windowMs,
  limit: Math.max(1, env.rateLimit.agent || 20),
});
