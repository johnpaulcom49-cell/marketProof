import { env } from "../config/env.js";
import { fetchJson } from "../utils/fetchJson.js";
import { HttpError } from "../utils/httpError.js";
import { logger, safeError } from "../utils/logger.js";
import { cached } from "./cache.js";

const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const TOKEN_2022_PROGRAM = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

let rpcId = 0;

async function rpc(method, params) {
  rpcId += 1;
  const { payload } = await fetchJson(env.solana.rpcUrl, {
    method: "POST",
    provider: "Solana RPC",
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: rpcId,
      method,
      params,
    }),
  });

  if (payload?.error) {
    throw new HttpError(
      502,
      "solana_rpc_error",
      payload.error.message || "Solana RPC returned an error",
      { rpcCode: payload.error.code },
      { expose: true, provider: "Solana RPC" },
    );
  }

  return payload?.result;
}

function normalizeMintAccount(mint, account, slot) {
  if (!account?.value) {
    return { exists: false, isMint: false, mint, slot: slot ?? null };
  }

  const value = account.value;
  const parsed = value.data?.parsed;
  const info = parsed?.info;
  const isTokenProgram = value.owner === TOKEN_PROGRAM || value.owner === TOKEN_2022_PROGRAM;

  if (!isTokenProgram || parsed?.type !== "mint" || !info) {
    return {
      exists: true,
      isMint: false,
      mint,
      ownerProgram: value.owner || null,
      slot: slot ?? null,
    };
  }

  const decimals = Number(info.decimals);
  const supplyRaw = info.supply ?? null;
  const supplyUi =
    supplyRaw !== null && Number.isFinite(decimals)
      ? Number(supplyRaw) / 10 ** decimals
      : null;

  return {
    exists: true,
    isMint: true,
    mint,
    ownerProgram: value.owner,
    tokenProgram:
      value.owner === TOKEN_2022_PROGRAM ? "token-2022" : "spl-token",
    decimals: Number.isFinite(decimals) ? decimals : null,
    supplyRaw,
    supplyUi: Number.isFinite(supplyUi) ? supplyUi : null,
    mintAuthority: info.mintAuthority ?? null,
    freezeAuthority: info.freezeAuthority ?? null,
    isInitialized: info.isInitialized ?? null,
    slot: slot ?? null,
    fetchedAt: new Date().toISOString(),
  };
}

export async function getMintAccount(mint) {
  return cached(`solana:mint:${mint}`, env.cacheTtl.solana, async () => {
    const started = Date.now();
    const account = await rpc("getAccountInfo", [
      mint,
      { encoding: "jsonParsed", commitment: env.solana.commitment },
    ]);

    const normalized = normalizeMintAccount(mint, account, account?.context?.slot);

    // getTokenSupply is a second on-chain view of the same mint. It is useful for
    // cross-checking supply but is not required — some RPC providers rate-limit it.
    if (normalized.isMint) {
      try {
        const supply = await rpc("getTokenSupply", [mint, { commitment: env.solana.commitment }]);
        if (supply?.value) {
          normalized.verifiedSupply = {
            amount: supply.value.amount ?? null,
            decimals: supply.value.decimals ?? null,
            uiAmount: supply.value.uiAmount ?? null,
            uiAmountString: supply.value.uiAmountString ?? null,
          };
        }
      } catch (error) {
        logger.warn("solana supply cross-check failed", {
          mint,
          error: safeError(error),
        });
      }
    }

    normalized.latencyMs = Date.now() - started;
    return normalized;
  });
}

export const solanaPrograms = { TOKEN_PROGRAM, TOKEN_2022_PROGRAM };
