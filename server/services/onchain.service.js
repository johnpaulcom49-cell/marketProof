import { env } from "../config/env.js";
import { fetchJson } from "../utils/fetchJson.js";
import { HttpError, notFound } from "../utils/httpError.js";
import { logger, safeError } from "../utils/logger.js";
import {
  asAuthority,
  asBoolean,
  asInteger,
  asNumber,
  isoFromUnix,
} from "../utils/normalize.js";
import { resolveCached } from "./cache.js";

export const NETWORK = "solana";

/** Public GeckoTerminal allows only a small number of requests per minute. */
const GECKO_MIN_INTERVAL_MS = 1600;
let geckoChain = Promise.resolve();
let geckoLastAt = 0;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function scheduleGecko(task) {
  const run = geckoChain.then(async () => {
    const wait = Math.max(0, GECKO_MIN_INTERVAL_MS - (Date.now() - geckoLastAt));
    if (wait > 0) await sleep(wait);
    try {
      return await task();
    } finally {
      geckoLastAt = Date.now();
    }
  });
  geckoChain = run.catch(() => {});
  return run;
}

const providerLabel = (provider) =>
  provider === "coingecko"
    ? `CoinGecko Onchain (${env.coingecko.tier})`
    : "GeckoTerminal (CoinGecko Onchain)";

export function buildQuery(params = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

async function coingeckoRequest(path, params) {
  const url = `${env.coingecko.baseUrl}/onchain${path}${buildQuery(params)}`;
  const result = await fetchJson(url, {
    provider: "CoinGecko",
    headers: { [env.coingecko.keyHeader]: env.coingecko.apiKey },
  });
  return { payload: result.payload, provider: "coingecko", latencyMs: result.latencyMs };
}

function geckoterminalRequest(path, params) {
  const url = `${env.geckoterminal.baseUrl}${path}${buildQuery(params)}`;
  return scheduleGecko(async () => {
    const result = await fetchJson(url, {
      provider: "GeckoTerminal",
      headers: { Accept: "application/json;version=20230302" },
    });
    return { payload: result.payload, provider: "geckoterminal", latencyMs: result.latencyMs };
  });
}

/**
 * Fetch a documented CoinGecko onchain resource. CoinGecko is used when a key is
 * configured; its keyless GeckoTerminal sibling uses the same resource shape and
 * is used otherwise. Failures fall back to the other provider and, when both are
 * unavailable, to a stale cached snapshot where one exists.
 */
async function onchain(path, params, { ttl, cacheKey, staleTtlMs } = {}) {
  const key = `onchain:${cacheKey || path}:${JSON.stringify(params || {})}`;

  const result = await resolveCached(
    key,
    ttl,
    async () => {
      const failures = [];
      let coingeckoFailure = null;

      if (env.coingecko.enabled) {
        try {
          const response = await coingeckoRequest(path, params);
          return {
            payload: response.payload,
            provider: "coingecko",
            providerLabel: providerLabel("coingecko"),
            keyless: false,
            latencyMs: response.latencyMs,
          };
        } catch (error) {
          coingeckoFailure = error;
          failures.push(error);
          logger.warn("CoinGecko onchain request failed; trying GeckoTerminal fallback", {
            path,
            error: safeError(error),
          });
        }
      }

      try {
        const response = await geckoterminalRequest(path, params);
        return {
          payload: response.payload,
          provider: "geckoterminal",
          providerLabel: providerLabel("geckoterminal"),
          keyless: true,
          latencyMs: response.latencyMs,
          coingeckoFallback: Boolean(coingeckoFailure),
        };
      } catch (error) {
        failures.push(error);
      }

      const notFoundFailure = failures.find((error) => error.status === 404);
      if (notFoundFailure) {
        throw notFound("Token or pool was not found by CoinGecko's onchain data");
      }

      const rateLimited = failures.find((error) => error.status === 429);
      if (rateLimited) {
        throw new HttpError(
          429,
          "upstream_rate_limited",
          "CoinGecko's onchain data provider is rate limiting requests",
          undefined,
          { expose: true, retryAfter: rateLimited.retryAfter ?? 30, provider: "CoinGecko" },
        );
      }

      throw new HttpError(
        502,
        "onchain_provider_unavailable",
        "CoinGecko's onchain data provider is currently unavailable",
        { attempts: failures.map((error) => error.code) },
        { expose: true, provider: "CoinGecko" },
      );
    },
    { staleTtlMs },
  );

  return {
    ...result.value,
    stale: result.stale,
    cachedAt: result.cachedAt ? new Date(result.cachedAt).toISOString() : null,
    cacheError: result.cacheError ? safeError(result.cacheError) : null,
  };
}

function indexIncluded(included = []) {
  const map = new Map();
  for (const item of included) {
    map.set(item.id, item);
  }
  return map;
}

const stripNetwork = (id) => (id ? String(id).replace(`${NETWORK}_`, "") : null);

function includedResource(map, relationship) {
  const id = relationship?.data?.id;
  return id ? map.get(id) || null : null;
}

function normalizeTokenResource(resource) {
  const attrs = resource?.attributes || {};
  const rawSymbol = attrs.symbol ?? null;
  return {
    address: attrs.address || stripNetwork(resource?.id),
    name: attrs.name ?? null,
    symbol: rawSymbol ? String(rawSymbol).replace(/^\$/, "") : null,
    decimals: asInteger(attrs.decimals),
    imageUrl: attrs.image_url ?? null,
    coingeckoCoinId: attrs.coingecko_coin_id ?? null,
  };
}

function normalizeTransactions(txns) {
  if (!txns) return null;
  return {
    buys: asInteger(txns.buys),
    sells: asInteger(txns.sells),
    buyers: asInteger(txns.buyers),
    sellers: asInteger(txns.sellers),
    uniqueTraders: asInteger(txns.unique_traders),
    total: (asInteger(txns.buys) ?? 0) + (asInteger(txns.sells) ?? 0),
  };
}

function normalizePool(resource, includedById) {
  const attrs = resource?.attributes || {};
  const baseResource = includedResource(includedById, resource?.relationships?.base_token);
  const quoteResource = includedResource(includedById, resource?.relationships?.quote_token);
  const dexResource = includedResource(includedById, resource?.relationships?.dex);

  const baseToken = baseResource ? normalizeTokenResource(baseResource) : null;
  const quoteToken = quoteResource ? normalizeTokenResource(quoteResource) : null;

  const txns24h = attrs.transactions?.h24 || null;

  return {
    address: attrs.address || stripNetwork(resource?.id),
    name: attrs.name || attrs.pool_name || null,
    poolName: attrs.pool_name ?? null,
    dex: {
      id: resource?.relationships?.dex?.data?.id ?? null,
      name: dexResource?.attributes?.name ?? resource?.relationships?.dex?.data?.id ?? null,
    },
    baseToken,
    quoteToken,
    baseTokenAddress: baseToken?.address || stripNetwork(resource?.relationships?.base_token?.data?.id),
    quoteTokenAddress:
      quoteToken?.address || stripNetwork(resource?.relationships?.quote_token?.data?.id),
    baseTokenPriceUsd: asNumber(attrs.base_token_price_usd),
    quoteTokenPriceUsd: asNumber(attrs.quote_token_price_usd),
    tokenPriceUsd: asNumber(attrs.token_price_usd),
    priceChange24hPct: asNumber(attrs.price_change_percentage?.h24),
    volume24hUsd: asNumber(attrs.volume_usd?.h24),
    reserveUsd: asNumber(attrs.reserve_in_usd),
    marketCapUsd: asNumber(attrs.market_cap_usd),
    fdvUsd: asNumber(attrs.fdv_usd),
    transactions24h: normalizeTransactions(txns24h),
    poolCreatedAt: attrs.pool_created_at ?? null,
    lastTradeAt: isoFromUnix(attrs.last_trade_timestamp),
    lastTradeTimestamp: asNumber(attrs.last_trade_timestamp),
    lockedLiquidityPct: asNumber(attrs.locked_liquidity_percentage),
    baseTokenLiquidityUsd: asNumber(attrs.base_token_liquidity_usd),
    quoteTokenLiquidityUsd: asNumber(attrs.quote_token_liquidity_usd),
    provider: null,
  };
}

export async function getTokenMarket(mint) {
  const result = await onchain(
    `/networks/${NETWORK}/tokens/${mint}`,
    { include: "top_pools" },
    { ttl: env.cacheTtl.tokenMarket, cacheKey: `token-market:${mint}` },
  );

  const data = result.payload?.data;
  if (!data) throw notFound("Token was not found by CoinGecko's onchain data");

  const attrs = data.attributes || {};
  const includedById = indexIncluded(result.payload?.included);
  const includedPools = (result.payload?.included || []).filter(
    (item) => item.type === "pool",
  );

  const pools = includedPools
    .map((pool) => ({
      ...normalizePool(pool, includedById),
      provider: result.provider,
    }))
    .sort((a, b) => (b.reserveUsd ?? 0) - (a.reserveUsd ?? 0));

  return {
    token: {
      ...normalizeTokenResource(data),
      totalSupply: asNumber(attrs.total_supply),
      normalizedTotalSupply: asNumber(attrs.normalized_total_supply),
      priceUsd: asNumber(attrs.price_usd),
      fdvUsd: asNumber(attrs.fdv_usd),
      reserveUsd: asNumber(attrs.total_reserve_in_usd),
      volume24hUsd: asNumber(attrs.volume_usd?.h24),
      marketCapUsd: asNumber(attrs.market_cap_usd),
      priceChange24hPct: asNumber(attrs.price_change_percentage?.h24),
      lastTradeTimestamp: asNumber(attrs.last_trade_timestamp),
      lastTradeAt: isoFromUnix(attrs.last_trade_timestamp),
      launchpad: attrs.launchpad_details ?? null,
    },
    pools,
    provider: result.provider,
    providerLabel: result.providerLabel,
    keyless: result.keyless,
    stale: result.stale,
    cachedAt: result.cachedAt,
    coingeckoFallback: Boolean(result.coingeckoFallback),
    latencyMs: result.latencyMs,
  };
}

export async function getTokenInfo(mint) {
  const result = await onchain(
    `/networks/${NETWORK}/tokens/${mint}/info`,
    {},
    { ttl: env.cacheTtl.tokenInfo, cacheKey: `token-info:${mint}` },
  );

  const data = result.payload?.data;
  if (!data) throw notFound("Token metadata was not found");

  const attrs = data.attributes || {};
  return {
    token: {
      ...normalizeTokenResource(data),
      websites: Array.isArray(attrs.websites) ? attrs.websites : [],
      description: attrs.description ?? null,
      twitterHandle: attrs.twitter_handle ?? null,
      telegramHandle: attrs.telegram_handle ?? null,
      discordUrl: attrs.discord_url ?? null,
      gtScore: asNumber(attrs.gt_score),
      gtScoreDetails: attrs.gt_score_details ?? null,
      verified: asBoolean(attrs.gt_verified),
      categories: Array.isArray(attrs.categories) ? attrs.categories : [],
      holdersCount: asInteger(attrs.holders?.count),
      holderDistribution: attrs.holders?.distribution_percentage ?? null,
      mintAuthority: asAuthority(attrs.mint_authority),
      freezeAuthority: asAuthority(attrs.freeze_authority),
      isHoneypot: asBoolean(attrs.is_honeypot),
      isNsfw: asBoolean(attrs.is_nsfw),
      developerAddress: attrs.developer_address ?? null,
      developerHoldingPct: asNumber(attrs.developer_holding_percentage),
    },
    provider: result.provider,
    providerLabel: result.providerLabel,
    keyless: result.keyless,
    stale: result.stale,
    cachedAt: result.cachedAt,
  };
}

export async function getTokenPools(mint, { page = 1, sort } = {}) {
  const result = await onchain(
    `/networks/${NETWORK}/tokens/${mint}/pools`,
    {
      include: "base_token,quote_token,dex",
      page,
      sort: sort || "h24_volume_usd_liquidity_desc",
    },
    { ttl: env.cacheTtl.pools, cacheKey: `token-pools:${mint}:${page}:${sort || "default"}` },
  );

  const includedById = indexIncluded(result.payload?.included);
  const pools = (result.payload?.data || []).map((pool) => ({
    ...normalizePool(pool, includedById),
    provider: result.provider,
  }));

  return {
    pools,
    provider: result.provider,
    providerLabel: result.providerLabel,
    keyless: result.keyless,
    stale: result.stale,
    cachedAt: result.cachedAt,
  };
}

export async function getPool(address) {
  const result = await onchain(
    `/networks/${NETWORK}/pools/${address}`,
    { include: "base_token,quote_token,dex" },
    { ttl: env.cacheTtl.pools, cacheKey: `pool:${address}` },
  );

  const data = result.payload?.data;
  if (!data) throw notFound("Pool was not found");

  const includedById = indexIncluded(result.payload?.included);
  return {
    pool: {
      ...normalizePool(data, includedById),
      provider: result.provider,
    },
    provider: result.provider,
    providerLabel: result.providerLabel,
    keyless: result.keyless,
    stale: result.stale,
    cachedAt: result.cachedAt,
  };
}

export async function getPoolOhlcv(
  address,
  { timeframe = "hour", aggregate = 1, limit = 100 } = {},
) {
  const result = await onchain(
    `/networks/${NETWORK}/pools/${address}/ohlcv/${timeframe}`,
    { aggregate, limit, currency: "usd" },
    {
      ttl: env.cacheTtl.ohlcv,
      cacheKey: `ohlcv:${address}:${timeframe}:${aggregate}:${limit}`,
    },
  );

  const rows = result.payload?.data?.attributes?.ohlcv_list;
  if (!Array.isArray(rows)) {
    return {
      candles: [],
      provider: result.provider,
      providerLabel: result.providerLabel,
      keyless: result.keyless,
      stale: result.stale,
      cachedAt: result.cachedAt,
    };
  }

  const candles = rows
    .map((row) => {
      const [timestamp, open, high, low, close, volume] = row;
      return {
        timestamp: asInteger(timestamp),
        time: isoFromUnix(timestamp),
        open: asNumber(open),
        high: asNumber(high),
        low: asNumber(low),
        close: asNumber(close),
        volumeUsd: asNumber(volume),
      };
    })
    .filter((candle) => candle.timestamp && candle.close !== null)
    .sort((a, b) => a.timestamp - b.timestamp);

  return {
    candles,
    provider: result.provider,
    providerLabel: result.providerLabel,
    keyless: result.keyless,
    stale: result.stale,
    cachedAt: result.cachedAt,
  };
}

export async function searchPools(query, { page = 1 } = {}) {
  const result = await onchain(
    "/search/pools",
    {
      query,
      network: NETWORK,
      include: "base_token,quote_token,dex",
      page,
    },
    { ttl: env.cacheTtl.search, cacheKey: `search:${query}:${page}` },
  );

  const includedById = indexIncluded(result.payload?.included);
  const pools = (result.payload?.data || []).map((pool) => ({
    ...normalizePool(pool, includedById),
    provider: result.provider,
  }));

  return {
    pools,
    provider: result.provider,
    providerLabel: result.providerLabel,
    keyless: result.keyless,
    stale: result.stale,
    cachedAt: result.cachedAt,
  };
}

export const onchainProvider = {
  network: NETWORK,
  providerLabel,
};
