/**
 * SAMPLE DATA — demonstration only.
 *
 * Every value in this file is an illustrative snapshot for interface
 * development. It is NOT live market data and must not be used to make
 * trading decisions. The UI reads everything through src/services/api.js so
 * the real Express / CoinGecko / Solana backend can be connected without
 * rewriting page components. See docs/ARCHITECTURE.md.
 */

const LABELS = ["00:00", "03:00", "06:00", "09:00", "12:00", "15:00", "18:00", "21:00", "24:00"];

const history = (points) =>
  points.map((price, i) => ({
    t: LABELS[i] ?? `T${i}`,
    price: Number(price.toFixed(price < 0.01 ? 8 : 4)),
  }));

export const sampleTokens = [
  {
    id: "sol",
    symbol: "SOL",
    name: "Solana",
    mint: "So11111111111111111111111111111111111111112",
    priceUSD: 184.32,
    change24h: 3.8,
    volume24hUSD: 3_240_000_000,
    liquidityUSD: 412_000_000,
    marketCapUSD: 89_600_000_000,
    holders: 5_840_000,
    score: 92,
    confidence: "High",
    verdict: "Data broadly consistent",
    summary:
      "Identity, pricing and liquidity agree across every source checked. The displayed price is fresh and supported by deep, distributed liquidity.",
    updatedMinsAgo: 2,
    spark: [172, 176, 174, 179, 181, 180, 184, 183, 184.32],
    priceHistory: history([172.4, 175.9, 174.2, 178.6, 181.1, 179.8, 182.4, 183.1, 184.32]),
    sources: [
      { name: "CoinGecko", kind: "Aggregator", priceUSD: 184.3, freshness: "2m ago", status: "pass" },
      { name: "Jupiter", kind: "DEX aggregator", priceUSD: 184.35, freshness: "1m ago", status: "pass" },
      { name: "Orca", kind: "DEX pool", priceUSD: 184.28, freshness: "just now", status: "pass" },
    ],
    categories: [
      { key: "identity", label: "Token identity", score: 96, note: "Mint matches the canonical wrapped SOL address." },
      { key: "freshness", label: "Price freshness", score: 94, note: "Cross-source prices within 0.12% and updated 2m ago." },
      { key: "liquidity", label: "Liquidity", score: 90, note: "Deep pools across multiple venues; no dominant thin pool." },
      { key: "activity", label: "Trading activity", score: 88, note: "24h volume is broad-based across venues, not a single spike." },
      { key: "consistency", label: "Data consistency", score: 93, note: "No material disagreements between sources." },
    ],
    checks: [
      { name: "Mint address matches canonical SOL mint", status: "pass", source: "Solana RPC", observed: "So111…11112", expected: "So111…11112", time: "2m ago" },
      { name: "Cross-source price spread", status: "pass", source: "CoinGecko vs DEX pools", observed: "0.12%", expected: "< 1.0%", time: "2m ago" },
      { name: "Price update cadence", status: "pass", source: "Aggregator feed", observed: "Every ~60s", expected: "< 5m", time: "3m ago" },
      { name: "Liquidity depth (top pools)", status: "pass", source: "DEX pools", observed: "$412M combined", expected: "> $10M", time: "4m ago" },
      { name: "Volume concentration", status: "pass", source: "Venue breakdown", observed: "Top venue 31%", expected: "< 70%", time: "5m ago" },
    ],
  },
  {
    id: "usdc",
    symbol: "USDC",
    name: "USD Coin (Solana)",
    mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    priceUSD: 1.0,
    change24h: 0.01,
    volume24hUSD: 980_000_000,
    liquidityUSD: 3_100_000_000,
    marketCapUSD: 2_450_000_000,
    holders: 1_920_000,
    score: 95,
    confidence: "High",
    verdict: "Data broadly consistent",
    summary:
      "The issuer mint resolves correctly and the peg is holding within a tight band. Updates arrive every minute and liquidity is exceptionally deep.",
    updatedMinsAgo: 1,
    spark: [1.0, 1.0, 0.999, 1.001, 1.0, 1.0, 0.999, 1.0, 1.0],
    priceHistory: history([1.0, 1.0, 0.999, 1.001, 1.0, 1.0002, 0.9998, 1.0, 1.0]),
    sources: [
      { name: "CoinGecko", kind: "Aggregator", priceUSD: 1.0001, freshness: "1m ago", status: "pass" },
      { name: "Jupiter", kind: "DEX aggregator", priceUSD: 1.0, freshness: "just now", status: "pass" },
      { name: "Raydium", kind: "DEX pool", priceUSD: 1.0002, freshness: "just now", status: "pass" },
    ],
    categories: [
      { key: "identity", label: "Token identity", score: 98, note: "Issuer mint matches Circle's canonical Solana USDC." },
      { key: "freshness", label: "Price freshness", score: 97, note: "Peg maintained; updates every minute." },
      { key: "liquidity", label: "Liquidity", score: 96, note: "Very deep liquidity on Solana venues." },
      { key: "activity", label: "Trading activity", score: 92, note: "Steady, distributed volume." },
      { key: "consistency", label: "Data consistency", score: 95, note: "Sources agree within 0.03%." },
    ],
    checks: [
      { name: "Mint address matches issuer mint", status: "pass", source: "Solana RPC", observed: "EPjFW…Dt1v", expected: "EPjFW…Dt1v", time: "1m ago" },
      { name: "Peg deviation", status: "pass", source: "CoinGecko vs DEX pools", observed: "0.03%", expected: "< 0.5%", time: "1m ago" },
      { name: "Price update cadence", status: "pass", source: "Aggregator feed", observed: "Every ~60s", expected: "< 5m", time: "2m ago" },
      { name: "Liquidity depth (top pools)", status: "pass", source: "DEX pools", observed: "$3.1B combined", expected: "> $10M", time: "2m ago" },
    ],
  },
  {
    id: "jup",
    symbol: "JUP",
    name: "Jupiter",
    mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
    priceUSD: 0.842,
    change24h: -1.9,
    volume24hUSD: 68_400_000,
    liquidityUSD: 24_800_000,
    marketCapUSD: 1_270_000_000,
    holders: 284_000,
    score: 74,
    confidence: "Medium",
    verdict: "Usable, with cautions",
    summary:
      "Token identity is confirmed and liquidity is adequate, but one price source is lagging and the cross-source spread is above the comfort threshold.",
    updatedMinsAgo: 9,
    spark: [0.91, 0.89, 0.9, 0.87, 0.88, 0.86, 0.85, 0.848, 0.842],
    priceHistory: history([0.91, 0.89, 0.902, 0.871, 0.879, 0.861, 0.852, 0.848, 0.842]),
    sources: [
      { name: "CoinGecko", kind: "Aggregator", priceUSD: 0.842, freshness: "9m ago", status: "warn" },
      { name: "Jupiter", kind: "DEX aggregator", priceUSD: 0.849, freshness: "just now", status: "pass" },
      { name: "Meteora", kind: "DEX pool", priceUSD: 0.857, freshness: "31m ago", status: "warn" },
    ],
    categories: [
      { key: "identity", label: "Token identity", score: 90, note: "Mint matches Jupiter's published address." },
      { key: "freshness", label: "Price freshness", score: 68, note: "One source is ~22 minutes behind the others." },
      { key: "liquidity", label: "Liquidity", score: 76, note: "Adequate depth, concentrated in two pools." },
      { key: "activity", label: "Trading activity", score: 71, note: "Normal activity; no wash-trade signature detected." },
      { key: "consistency", label: "Data consistency", score: 70, note: "Cross-source spread of 1.8% is above the 1% comfort threshold." },
    ],
    checks: [
      { name: "Mint address matches canonical JUP mint", status: "pass", source: "Solana RPC", observed: "JUPyi…M5v", expected: "JUPyi…M5v", time: "9m ago" },
      { name: "Cross-source price spread", status: "warn", source: "CoinGecko vs DEX pools", observed: "1.8%", expected: "< 1.0%", time: "9m ago" },
      { name: "Price update cadence", status: "warn", source: "Aggregator feed", observed: "One source 22m stale", expected: "< 5m", time: "9m ago" },
      { name: "Liquidity depth (top pools)", status: "pass", source: "DEX pools", observed: "$24.8M combined", expected: "> $10M", time: "11m ago" },
      { name: "Volume concentration", status: "pass", source: "Venue breakdown", observed: "Top venue 48%", expected: "< 70%", time: "12m ago" },
    ],
  },
  {
    id: "wif",
    symbol: "WIF",
    name: "dogwifhat",
    mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
    priceUSD: 1.864,
    change24h: 11.4,
    volume24hUSD: 214_000_000,
    liquidityUSD: 9_600_000,
    marketCapUSD: 1_860_000_000,
    holders: 198_000,
    score: 52,
    confidence: "Low",
    verdict: "Treat displayed data with caution",
    summary:
      "The displayed price is stale while DEX pools have moved materially, and sources disagree by 4.6%. Do not treat the quoted price as current without re-checking.",
    updatedMinsAgo: 31,
    spark: [1.42, 1.55, 1.49, 1.68, 1.61, 1.79, 1.72, 1.81, 1.864],
    priceHistory: history([1.42, 1.55, 1.49, 1.68, 1.61, 1.79, 1.72, 1.81, 1.864]),
    sources: [
      { name: "CoinGecko", kind: "Aggregator", priceUSD: 1.864, freshness: "31m ago", status: "fail" },
      { name: "Jupiter", kind: "DEX aggregator", priceUSD: 1.951, freshness: "just now", status: "pass" },
      { name: "Orca", kind: "DEX pool", priceUSD: 1.948, freshness: "just now", status: "pass" },
    ],
    categories: [
      { key: "identity", label: "Token identity", score: 84, note: "Mint matches the widely circulated WIF mint." },
      { key: "freshness", label: "Price freshness", score: 38, note: "Most recent update 31 minutes ago — stale for a fast-moving memecoin." },
      { key: "liquidity", label: "Liquidity", score: 44, note: "Thin liquidity relative to volume; slippage risk is material." },
      { key: "activity", label: "Trading activity", score: 58, note: "Sharp volume spike concentrated in a short window." },
      { key: "consistency", label: "Data consistency", score: 41, note: "Sources disagree by 4.6%; market cap figures diverge." },
    ],
    checks: [
      { name: "Mint address matches canonical WIF mint", status: "pass", source: "Solana RPC", observed: "EKpQG…zsep", expected: "EKpQG…zsep", time: "31m ago" },
      { name: "Cross-source price spread", status: "fail", source: "CoinGecko vs DEX pools", observed: "4.6%", expected: "< 1.0%", time: "31m ago" },
      { name: "Price update cadence", status: "fail", source: "Aggregator feed", observed: "31m stale", expected: "< 5m", time: "31m ago" },
      { name: "Liquidity depth (top pools)", status: "warn", source: "DEX pools", observed: "$9.6M combined", expected: "> $10M", time: "33m ago" },
      { name: "Volume concentration", status: "warn", source: "Venue breakdown", observed: "Top venue 67%", expected: "< 70%", time: "35m ago" },
    ],
  },
  {
    id: "bonk",
    symbol: "BONK",
    name: "Bonk",
    mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
    priceUSD: 0.0000324,
    change24h: -4.2,
    volume24hUSD: 96_000_000,
    liquidityUSD: 18_300_000,
    marketCapUSD: 2_210_000_000,
    holders: 820_000,
    score: 63,
    confidence: "Medium",
    verdict: "Usable, with cautions",
    summary:
      "Identity is confirmed and liquidity is acceptable, but updates lag during volatility spikes and the 2.3% source spread deserves attention.",
    updatedMinsAgo: 14,
    spark: [0.000036, 0.000035, 0.0000365, 0.000034, 0.0000335, 0.0000342, 0.000033, 0.0000328, 0.0000324],
    priceHistory: history([0.000036, 0.000035, 0.0000365, 0.000034, 0.0000335, 0.0000342, 0.000033, 0.0000328, 0.0000324]),
    sources: [
      { name: "CoinGecko", kind: "Aggregator", priceUSD: 0.0000324, freshness: "14m ago", status: "warn" },
      { name: "Jupiter", kind: "DEX aggregator", priceUSD: 0.0000331, freshness: "2m ago", status: "pass" },
      { name: "Raydium", kind: "DEX pool", priceUSD: 0.0000332, freshness: "just now", status: "pass" },
    ],
    categories: [
      { key: "identity", label: "Token identity", score: 88, note: "Mint matches the canonical BONK mint." },
      { key: "freshness", label: "Price freshness", score: 60, note: "Updates lag during volatility spikes." },
      { key: "liquidity", label: "Liquidity", score: 66, note: "Moderate depth for its market cap." },
      { key: "activity", label: "Trading activity", score: 62, note: "Elevated but distributed volume." },
      { key: "consistency", label: "Data consistency", score: 55, note: "2.3% cross-source spread." },
    ],
    checks: [
      { name: "Mint address matches canonical BONK mint", status: "pass", source: "Solana RPC", observed: "DezXA…G7tQ", expected: "DezXA…G7tQ", time: "14m ago" },
      { name: "Cross-source price spread", status: "warn", source: "CoinGecko vs DEX pools", observed: "2.3%", expected: "< 1.0%", time: "14m ago" },
      { name: "Price update cadence", status: "warn", source: "Aggregator feed", observed: "14m stale", expected: "< 5m", time: "15m ago" },
      { name: "Liquidity depth (top pools)", status: "pass", source: "DEX pools", observed: "$18.3M combined", expected: "> $10M", time: "16m ago" },
    ],
  },
  {
    id: "pyth",
    symbol: "PYTH",
    name: "Pyth Network",
    mint: "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3",
    priceUSD: 0.3184,
    change24h: 2.6,
    volume24hUSD: 41_200_000,
    liquidityUSD: 12_400_000,
    marketCapUSD: 1_180_000_000,
    holders: 142_000,
    score: 81,
    confidence: "High",
    verdict: "Data broadly consistent",
    summary:
      "The mint resolves correctly and price updates are timely. Liquidity is moderate but sufficient; one source is marginally behind the others.",
    updatedMinsAgo: 5,
    spark: [0.31, 0.315, 0.312, 0.319, 0.317, 0.321, 0.319, 0.317, 0.3184],
    priceHistory: history([0.31, 0.315, 0.312, 0.319, 0.317, 0.321, 0.319, 0.317, 0.3184]),
    sources: [
      { name: "CoinGecko", kind: "Aggregator", priceUSD: 0.3184, freshness: "5m ago", status: "pass" },
      { name: "Jupiter", kind: "DEX aggregator", priceUSD: 0.3191, freshness: "1m ago", status: "pass" },
      { name: "Orca", kind: "DEX pool", priceUSD: 0.3153, freshness: "3m ago", status: "warn" },
    ],
    categories: [
      { key: "identity", label: "Token identity", score: 94, note: "Mint matches Pyth Network's published Solana address." },
      { key: "freshness", label: "Price freshness", score: 86, note: "All sources updated within the last 5 minutes." },
      { key: "liquidity", label: "Liquidity", score: 74, note: "Moderate depth across three venues." },
      { key: "activity", label: "Trading activity", score: 82, note: "Volume is consistent with the seven-day sample range." },
      { key: "consistency", label: "Data consistency", score: 71, note: "1.2% spread is just above the preferred threshold." },
    ],
    checks: [
      { name: "Mint address matches canonical PYTH mint", status: "pass", source: "Solana RPC", observed: "HZ1Jo…BCt3", expected: "HZ1Jo…BCt3", time: "5m ago" },
      { name: "Cross-source price spread", status: "warn", source: "CoinGecko vs DEX pools", observed: "1.2%", expected: "< 1.0%", time: "5m ago" },
      { name: "Price update cadence", status: "pass", source: "Aggregator feed", observed: "5m old", expected: "< 5m", time: "5m ago" },
      { name: "Liquidity depth (top pools)", status: "pass", source: "DEX pools", observed: "$12.4M combined", expected: "> $10M", time: "7m ago" },
    ],
  },
  {
    id: "jto",
    symbol: "JTO",
    name: "Jito",
    mint: "jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL",
    priceUSD: 2.84,
    change24h: -3.6,
    volume24hUSD: 88_000_000,
    liquidityUSD: 7_200_000,
    marketCapUSD: 1_020_000_000,
    holders: 96_000,
    score: 61,
    confidence: "Medium",
    verdict: "Treat displayed data with caution",
    summary:
      "Identity is confirmed, but the displayed price is 23 minutes old, liquidity is below the preferred depth and sources disagree by 3.1%.",
    updatedMinsAgo: 23,
    spark: [3.02, 2.98, 3.01, 2.94, 2.91, 2.88, 2.86, 2.87, 2.84],
    priceHistory: history([3.02, 2.98, 3.01, 2.94, 2.91, 2.88, 2.86, 2.87, 2.84]),
    sources: [
      { name: "CoinGecko", kind: "Aggregator", priceUSD: 2.84, freshness: "23m ago", status: "fail" },
      { name: "Jupiter", kind: "DEX aggregator", priceUSD: 2.92, freshness: "2m ago", status: "pass" },
      { name: "Meteora", kind: "DEX pool", priceUSD: 2.93, freshness: "just now", status: "pass" },
    ],
    categories: [
      { key: "identity", label: "Token identity", score: 86, note: "Mint matches Jito's published Solana address." },
      { key: "freshness", label: "Price freshness", score: 48, note: "The primary feed has not updated in 23 minutes." },
      { key: "liquidity", label: "Liquidity", score: 54, note: "Below the preferred depth for the observed volume." },
      { key: "activity", label: "Trading activity", score: 64, note: "Activity is elevated relative to the seven-day sample range." },
      { key: "consistency", label: "Data consistency", score: 53, note: "Sources disagree by 3.1%." },
    ],
    checks: [
      { name: "Mint address matches canonical JTO mint", status: "pass", source: "Solana RPC", observed: "jtojt…mCL", expected: "jtojt…mCL", time: "23m ago" },
      { name: "Cross-source price spread", status: "fail", source: "CoinGecko vs DEX pools", observed: "3.1%", expected: "< 1.0%", time: "23m ago" },
      { name: "Price update cadence", status: "fail", source: "Aggregator feed", observed: "23m stale", expected: "< 5m", time: "23m ago" },
      { name: "Liquidity depth (top pools)", status: "warn", source: "DEX pools", observed: "$7.2M combined", expected: "> $10M", time: "25m ago" },
      { name: "Volume concentration", status: "pass", source: "Venue breakdown", observed: "Top venue 52%", expected: "< 70%", time: "26m ago" },
    ],
  },
];

export const getSampleToken = (idOrSymbolOrMint) => {
  if (!idOrSymbolOrMint) return null;
  const q = String(idOrSymbolOrMint).trim().toLowerCase();
  return (
    sampleTokens.find(
      (t) =>
        t.id === q ||
        t.symbol.toLowerCase() === q ||
        t.name.toLowerCase() === q ||
        t.mint.toLowerCase() === q,
    ) || null
  );
};

