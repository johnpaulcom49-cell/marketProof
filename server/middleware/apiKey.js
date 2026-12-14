import { timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";
import { HttpError } from "../utils/httpError.js";
import { verifyApiKey, verifySupabaseUser } from "../services/supabase.service.js";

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
 * User sessions or API keys authenticate /api/v1. Developer key-management
 * routes remain admin-only and never fall back to an unauthenticated bypass.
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
  req.workspaceKey = key.workspaceKey || env.workspaceKey;
  return next();
};

/** Accept a Supabase user session for the browser or a scoped API key for clients. */
export const optionalApiKey = async (req, res, next) => {
  req.workspaceKey = env.workspaceKey;
  const bearer = readBearer(req);
  const raw = bearer || req.get("x-api-key") || null;

  if (!raw) {
    if (!env.requireApiKey) return next();
    return next(
      new HttpError(
        401,
        "missing_authentication",
        "Sign in or provide a bearer API key",
        undefined,
        { expose: true },
      ),
    );
  }

  try {
    if (env.adminApiKey && safeEqual(raw, env.adminApiKey)) {
      req.apiKey = {
        id: "admin",
        workspaceKey: env.workspaceKey,
        label: "Admin key",
        scopes: ["*"],
        source: "env",
      };
      return next();
    }

    if (env.developerApiKey && safeEqual(raw, env.developerApiKey)) {
      req.apiKey = await verifyApiKey(raw);
      req.workspaceKey = req.apiKey.workspaceKey || env.workspaceKey;
      return next();
    }

    if (bearer && bearer.split(".").length === 3) {
      const user = await verifySupabaseUser(bearer);
      if (user?.id) {
        req.user = user;
        req.workspaceKey = user.id;
        return next();
      }
      return next(
        new HttpError(401, "invalid_authentication", "The session is invalid or expired", undefined, {
          expose: true,
        }),
      );
    }

    const key = await verifyApiKey(raw);
    if (key) {
      req.apiKey = key;
      req.workspaceKey = key.workspaceKey || env.workspaceKey;
      return next();
    }
    return next(
      new HttpError(401, "invalid_authentication", "The session or API key is invalid or expired", undefined, {
        expose: true,
      }),
    );
  } catch (error) {
    return next(error);
  }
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
