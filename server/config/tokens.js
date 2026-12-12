/**
 * Canonical Solana token registry.
 *
 * This is identity data only — mint addresses and display metadata. It contains
 * no prices or market figures. Market data always comes from CoinGecko onchain
 * (or its keyless GeckoTerminal API) at request time.
 *
 * Registry tokens keep a short stable `id` so existing report URLs such as
 * /app/report/wif keep working. Tokens that are not in the registry use the
 * mint address as their id.
 */
export const NETWORK = "solana";

export const TOKEN_REGISTRY = [
  {
    id: "sol",
    symbol: "SOL",
    name: "Solana",
    mint: "So11111111111111111111111111111111111111112",
    decimals: 9,
  },
  {
    id: "usdc",
    symbol: "USDC",
    name: "USD Coin",
    mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    decimals: 6,
  },
  {
    id: "jup",
    symbol: "JUP",
    name: "Jupiter",
    mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
    decimals: 6,
  },
  {
    id: "wif",
    symbol: "WIF",
    name: "dogwifhat",
    mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
    decimals: 6,
  },
  {
    id: "bonk",
    symbol: "BONK",
    name: "Bonk",
    mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
    decimals: 5,
  },
  {
    id: "pyth",
    symbol: "PYTH",
    name: "Pyth Network",
    mint: "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3",
    decimals: 6,
  },
  {
    id: "jto",
    symbol: "JTO",
    name: "Jito",
    mint: "jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL",
    decimals: 9,
  },
];

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const normalize = (value) => String(value ?? "").trim().toLowerCase();

const registryByMint = new Map(
  TOKEN_REGISTRY.map((token) => [token.mint, token]),
);

const registryByAlias = new Map();
for (const token of TOKEN_REGISTRY) {
  registryByAlias.set(token.id, token);
  registryByAlias.set(normalize(token.symbol), token);
  registryByAlias.set(normalize(token.name), token);
  registryByAlias.set(token.mint, token);
}

export const isMintAddress = (value) =>
  typeof value === "string" && BASE58.test(value.trim());

export function registryToken(query) {
  if (!query) return null;
  const value = String(query).trim();
  return (
    registryByMint.get(value) ||
    registryByAlias.get(normalize(value)) ||
    registryByAlias.get(value.replace(/^\$/, "").toLowerCase()) ||
    null
  );
}

export function registryTokenByMint(mint) {
  return mint ? registryByMint.get(mint) || null : null;
}

/**
 * Resolve a user query (ticker, name, id or mint) to a canonical identity.
 * Unknown values that look like a base58 mint are accepted as mint addresses.
 */
export function resolveQuery(query) {
  const value = String(query ?? "").trim();
  if (!value) return null;

  const known = registryToken(value);
  if (known) {
    return {
      ...known,
      query: value,
      canonical: true,
      mint: known.mint,
    };
  }

  if (isMintAddress(value)) {
    return {
      id: value,
      mint: value,
      symbol: null,
      name: null,
      decimals: null,
      query: value,
      canonical: false,
    };
  }

  return null;
}

/** Registry entries used by the frontend quick links and documented in meta. */
export const publicTokenCatalog = () =>
  TOKEN_REGISTRY.map(({ id, symbol, name, mint, decimals }) => ({
    id,
    symbol,
    name,
    mint,
    decimals,
  }));
