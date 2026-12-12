import { asyncHandler } from "../utils/httpError.js";
import { sendData, providerMeta } from "../utils/response.js";
import { getPool, getPoolOhlcv } from "../services/onchain.service.js";

export const detail = asyncHandler(async (req, res) => {
  const { address } = req.params;
  const result = await getPool(address);
  return sendData(res, req, result.pool, providerMeta(result));
});

export const ohlcv = asyncHandler(async (req, res) => {
  const { address, timeframe } = req.params;
  const { aggregate, limit } = req.validatedQuery;
  const result = await getPoolOhlcv(address, { timeframe, aggregate, limit });
  return sendData(res, req, result.candles, {
    ...providerMeta(result),
    timeframe,
    aggregate,
    count: result.candles.length,
  });
});
