import { timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";
import { HttpError } from "../utils/httpError.js";
import { verifyApiKey } from "../services/supabase.service.js";

const readBearer = (req) => {
  const header = req.get("authorization") || "";
  if (!header.toLowerCase().startsWith("bearer ")) return null;
  return header.slice(7).trim() || null;
};

const safeEqual = (a, b) => {
  if (!a || !b) return false;
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && timingSafeEqual(left, right);
};

/**
 * Optional API-key gate. With REQUIRE_API_KEY=1 every /api/v1 request must carry
 * a valid key. Developer key-management routes fail closed: they require
 * MARKETPROOF_ADMIN_KEY and never fall back to an unauthenticated bypass.
 */
export const requireApiKey = ({ adminOnly = false } = {}) => async (req, res, next) => {
  const raw = readBearer(req) || req.get("x-api-key") || null;

  if (adminOnly) {
    if (!env.adminApiKey) {
      return next(
        new HttpError(
          503,
          "admin_key_not_configured",
          "Developer key management is disabled until MARKETPROOF_ADMIN_KEY is configured",
          undefined,
          { expose: true },
        ),
      );
    }
    if (raw && safeEqual(raw, env.adminApiKey)) {
      req.apiKey = { id: "admin", label: "Admin key", scopes: ["*"], source: "env" };
      return next();
    }
    return next(
      new HttpError(401, raw ? "invalid_api_key" : "missing_api_key", "A valid admin key is required", undefined, {
        expose: true,
      }),
    );
  }

  if (!raw) {
    return next(
      new HttpError(401, "missing_api_key", "A bearer API key is required", undefined, {
        expose: true,
      }),
    );
  }

  const key = await verifyApiKey(raw);
  if (!key) {
    return next(
      new HttpError(401, "invalid_api_key", "The API key is invalid or revoked", undefined, {
        expose: true,
      }),
    );
  }

  req.apiKey = key;
  return next();
};

/** Apply the global key requirement only when explicitly enabled. */
export const optionalApiKey = (req, res, next) => {
  if (!env.requireApiKey) return next();
  return requireApiKey()(req, res, next);
};

/**
 * Scope gate for keyed developer access. In open mode (REQUIRE_API_KEY=0) the
 * first-party frontend is unaffected; when a key was verified by
 * `optionalApiKey`, its scopes are enforced (`*` is the environment/admin key).
 */
export const requireScope = (scope) => (req, res, next) => {
  const key = req.apiKey;
  if (!key) return next();
  const scopes = key.scopes || [];
  if (scopes.includes("*") || scopes.includes(scope)) return next();
  return next(
    new HttpError(403, "insufficient_scope", `This endpoint requires the ${scope} scope`, { requiredScope: scope }, {
      expose: true,
    }),
  );
};
