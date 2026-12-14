import { integrationStatus } from "../config/env.js";

export function integrationStatusWithPersistence(persistence) {
  return integrationStatus().map((integration) =>
    integration.name === "Supabase"
      ? {
          ...integration,
          configured: persistence.mode !== "memory",
          mode:
            persistence.mode === "supabase"
              ? "service-role"
              : persistence.mode === "unavailable"
                ? "unavailable"
                : "memory-fallback",
          detail: persistence.detail,
        }
      : integration,
  );
}
