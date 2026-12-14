import { z } from "zod";

const mint = z
  .string()
  .trim()
  .regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/, "Must be a base58 Solana address");

export const searchQuerySchema = z.object({
  q: z.string().trim().min(1, "Query parameter 'q' is required").max(120),
});

export const investigateSchema = z.object({
  query: z.string().trim().min(1, "Body field 'query' is required").max(120),
});

export const idsQuerySchema = z.object({
  ids: z
    .string()
    .trim()
    .max(600, "Too many ids")
    .optional()
    .default(""),
});

export const poolParamsSchema = z.object({
  address: mint,
});

export const tokenParamsSchema = z.object({
  token: z.string().trim().min(1, "Token reference is required").max(120),
});

export const tokenIdParamsSchema = z.object({
  tokenId: z.string().trim().min(1, "Token id is required").max(120),
});

export const idParamsSchema = z.object({
  id: z.string().trim().min(1, "Id is required").max(120),
});

export const ohlcvParamsSchema = z.object({
  address: mint,
  timeframe: z.enum(["minute", "hour", "day"]).default("hour"),
});

export const ohlcvQuerySchema = z.object({
  aggregate: z.coerce.number().int().min(1).max(60).default(1),
  limit: z.coerce.number().int().min(1).max(1000).default(100),
});

export const poolsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(20).default(1),
  sort: z
    .enum([
      "h24_volume_usd_liquidity_desc",
      "h24_tx_count_desc",
      "h24_volume_usd_desc",
      "h24_price_change_percentage_desc",
    ])
    .optional(),
});

export const watchlistItemSchema = z
  .object({
    tokenId: z.string().trim().min(1).max(120).optional(),
    mint: mint.optional(),
    symbol: z.string().trim().max(24).optional(),
    name: z.string().trim().max(120).optional(),
  })
  .refine((value) => Boolean(value.tokenId || value.mint), {
    message: "Provide tokenId or mint",
    path: ["tokenId"],
  });

export const preferencesSchema = z.object({
  stalePriceAlertMins: z.coerce.number().int().min(1).max(1440).optional(),
  spreadAlertPct: z.coerce.number().min(0.1).max(50).optional(),
  monitoringEnabled: z.boolean().optional(),
  pollingIntervalMinutes: z.coerce.number().int().min(1).max(1440).optional(),
  priceChangeAlertPct: z.coerce.number().min(0.1).max(100).optional(),
  liquidityDecreaseAlertPct: z.coerce.number().min(0.1).max(100).optional(),
  volumeChangeAlertPct: z.coerce.number().min(1).max(1000).optional(),
  emailAlerts: z.boolean().optional(),
  weeklyDigest: z.boolean().optional(),
});

export const profileSchema = z.object({
  displayName: z.string().trim().max(120).optional(),
  name: z.string().trim().max(120).optional(),
  email: z.string().trim().email().max(200).optional().or(z.literal("")),
  role: z.string().trim().max(120).optional(),
});

export const apiKeySchema = z.object({
  label: z.string().trim().min(1).max(80).default("Developer key"),
  scopes: z
    .array(
      z.enum(["reports:read", "tokens:read", "monitoring:read", "monitoring:write", "agent:ask"]),
    )
    .min(1)
    .max(5)
    .default(["reports:read"]),
});

export const monitoringCheckSchema = z.object({
  // Accept a full watchlist; the cycle itself caps work per run (see
  // runMonitoringCycle) and reports how many tokens were actually checked.
  ids: z.array(z.string().trim().min(1).max(120)).max(50).optional().default([]),
});

const agentHistoryMessage = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(2000),
});

export const agentAskSchema = z.object({
  question: z.string().trim().min(1, "Question is required").max(1000),
  history: z.array(agentHistoryMessage).max(8).optional().default([]),
});

export const agentTokenAskSchema = agentAskSchema
  .extend({
    query: z.string().trim().min(1).max(120).optional(),
    tokenId: z.string().trim().min(1).max(120).optional(),
  })
  .refine((value) => Boolean(value.query || value.tokenId), {
    message: "Provide query or tokenId",
    path: ["query"],
  });

export const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
