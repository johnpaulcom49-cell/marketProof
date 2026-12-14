import { asyncHandler, badRequest } from "../utils/httpError.js";
import { sendData } from "../utils/response.js";
import { resolveQuery } from "../config/tokens.js";
import { quotesFor } from "../services/investigation.service.js";
import {
  listWatchlist,
  upsertWatchlistItem,
  removeWatchlistItem,
} from "../services/supabase.service.js";

export const list = asyncHandler(async (req, res) => {
  const items = await listWatchlist(req.workspaceKey);
  return sendData(res, req, items, { count: items.length });
});

export const add = asyncHandler(async (req, res) => {
  const body = req.body;
  const query = body.tokenId || body.mint;
  const identity = resolveQuery(query);
  if (!identity) {
    throw badRequest("Provide a known tokenId or a valid Solana mint address", { query });
  }

  const item = await upsertWatchlistItem({
    tokenId: identity.id,
    mint: identity.mint,
    symbol: identity.symbol || body.symbol || null,
    name: identity.name || body.name || null,
  }, req.workspaceKey);

  return sendData(res, req, item, { stored: true });
});

export const remove = asyncHandler(async (req, res) => {
  const result = await removeWatchlistItem(req.params.tokenId, req.workspaceKey);
  return sendData(res, req, result);
});

export const quotes = asyncHandler(async (req, res) => {
  const ids = req.validatedQuery.ids
    ? req.validatedQuery.ids.split(",").map((item) => item.trim()).filter(Boolean)
    : (await listWatchlist(req.workspaceKey)).map((item) => item.tokenId);

  const tokens = await quotesFor(ids, { workspaceKey: req.workspaceKey });
  return sendData(res, req, tokens, {
    requested: ids.length,
    returned: tokens.length,
    note: "Quotes use one onchain market request per token and are cached. Run an investigation for full evidence checks.",
  });
});
