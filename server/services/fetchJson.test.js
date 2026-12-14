import assert from "node:assert/strict";
import { test } from "node:test";
import { env } from "../config/env.js";
import { getMintAccount } from "./solana.service.js";
import { fetchJson } from "../utils/fetchJson.js";

test("provider rate limits retain their structured status and retry guidance", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ error: "Too many requests" }), {
      status: 429,
      headers: { "Retry-After": "9" },
    });

  try {
    await assert.rejects(
      fetchJson("https://provider.invalid/data", { retries: 0, provider: "test provider" }),
      (error) =>
        error.status === 429 &&
        error.code === "upstream_rate_limited" &&
        error.retryAfter === 9 &&
        error.provider === "test provider",
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Solana RPC HTTP failures remain explicit upstream errors", async () => {
  const originalFetch = globalThis.fetch;
  const originalRpcUrl = env.solana.rpcUrl;
  const originalRetries = env.providerRetries;
  const originalCacheTtl = env.cacheTtl.solana;
  globalThis.fetch = async () => new Response("RPC unavailable", { status: 503 });
  env.solana.rpcUrl = "https://rpc.invalid";
  env.providerRetries = 0;
  env.cacheTtl.solana = 0;

  try {
    await assert.rejects(
      getMintAccount("So11111111111111111111111111111111111111112"),
      (error) => error.status === 502 && error.code === "upstream_error",
    );
  } finally {
    globalThis.fetch = originalFetch;
    env.solana.rpcUrl = originalRpcUrl;
    env.providerRetries = originalRetries;
    env.cacheTtl.solana = originalCacheTtl;
  }
});
