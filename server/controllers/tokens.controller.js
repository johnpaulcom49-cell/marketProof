import { asyncHandler, badRequest } from "../utils/httpError.js";
import { sendData, providerMeta } from "../utils/response.js";
import { resolveQuery } from "../config/tokens.js";
import { getTokenPools, getTokenInfo } from "../services/onchain.service.js";
import { getMintAccount } from "../services/solana.service.js";
import { searchTokens, investigate } from "../services/investigation.service.js";

const requireToken = (req) => {
  const identity = resolveQuery(req.params.token);
  if (!identity) {
    throw badRequest(
      "Provide a Solana mint address or a token that exists in the canonical registry",
      { token: req.params.token },
    );
  }
  return identity;
};

export const search = asyncHandler(async (req, res) => {
  const { q } = req.validatedQuery;
  const results = await searchTokens(q);
  return sendData(res, req, results, {
    query: q,
    count: results.length,
    note: "Registry matches are resolved against live onchain data; text matches come from the onchain pool index.",
  });
});

/** Full token snapshot: identity, market, metadata, onchain mint and findings. */
export const detail = asyncHandler(async (req, res) => {
  const identity = requireToken(req);
  const { report, storage } = await investigate(identity.mint, {
    persist: true,
    workspaceKey: req.workspaceKey,
  });
  return sendData(res, req, report, {
    storage,
    provider: report.provider,
    partial: report.provider.partial,
    stale: report.provider.stale,
  });
});

export const pools = asyncHandler(async (req, res) => {
  const identity = requireToken(req);
  const { page, sort } = req.validatedQuery;
  const result = await getTokenPools(identity.mint, { page, sort });
  return sendData(res, req, result.pools, {
    ...providerMeta(result),
    count: result.pools.length,
    page,
    token: identity.id,
    mint: identity.mint,
  });
});

export const info = asyncHandler(async (req, res) => {
  const identity = requireToken(req);
  const [marketInfoResult, onchainResult] = await Promise.allSettled([
    getTokenInfo(identity.mint),
    getMintAccount(identity.mint),
  ]);
  if (marketInfoResult.status === "rejected") throw marketInfoResult.reason;
  const onchain =
    onchainResult.status === "fulfilled" ? onchainResult.value : null;
  return sendData(
    res,
    req,
    {
      info: marketInfoResult.value.token,
      onchain,
      onchainStatus: onchain ? "available" : "unavailable",
      onchainErrorCode:
        onchainResult.status === "rejected"
          ? onchainResult.reason?.code || "solana_rpc_unavailable"
          : null,
    },
    {
      ...providerMeta(marketInfoResult.value),
      token: identity.id,
      mint: identity.mint,
    },
  );
});
