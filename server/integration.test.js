import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { createServer } from "./app.js";
import { resolveApiKeyRequirement } from "./config/env.js";

/**
 * HTTP integration tests against an ephemeral server. These deliberately avoid
 * upstream market calls (no CoinGecko/Solana traffic): they cover routing,
 * validation, status endpoints and in-memory persistence behaviour.
 */
describe("HTTP integration (offline)", () => {
  let server;
  let base;

  before(async () => {
    server = createServer().listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    base = `http://127.0.0.1:${server.address().port}/api`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  const get = async (path) => {
    const response = await fetch(`${base}${path}`);
    return { status: response.status, body: await response.json() };
  };
  const post = async (path, payload) => {
    const response = await fetch(`${base}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return { status: response.status, body: await response.json() };
  };
  const put = async (path, payload) => {
    const response = await fetch(`${base}${path}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return { status: response.status, body: await response.json() };
  };
  const remove = async (path) => {
    const response = await fetch(`${base}${path}`, { method: "DELETE" });
    return { status: response.status, body: await response.json() };
  };

  test("API-key enforcement is the production default with an explicit local override", () => {
    assert.equal(resolveApiKeyRequirement("production", undefined), true);
    assert.equal(resolveApiKeyRequirement("production", "0"), false);
    assert.equal(resolveApiKeyRequirement("development", undefined), false);
    assert.equal(resolveApiKeyRequirement("development", "1"), true);
  });

  test("health and meta report integrations", async () => {
    const health = await get("/health");
    assert.equal(health.status, 200);
    assert.equal(health.body.data.status, "ok");
    assert.equal(health.body.data.mode, "live");
    assert.ok(health.body.data.integrations.some((item) => item.name === "LLM Agent"));
    assert.ok(health.body.data.integrations.some((item) => item.name === "Monitoring Scheduler"));

    const meta = await get("/v1/meta");
    assert.equal(meta.status, 200);
    assert.ok(Array.isArray(meta.body.data.dataset.registry));
    assert.ok(meta.body.data.dataset.registry.length >= 1);
  });

  test("catalog returns registry identities without upstream calls", async () => {
    const catalog = await get("/v1/tokens/catalog");
    assert.equal(catalog.status, 200);
    assert.ok(Array.isArray(catalog.body.data));
    assert.ok(catalog.body.data.every((token) => token.mint && token.symbol));
  });

  test("validation errors are structured 400s", async () => {
    const missingQuery = await get("/v1/tokens/search");
    assert.equal(missingQuery.status, 400);
    assert.equal(missingQuery.body.code, "bad_request");

    const emptyInvestigation = await post("/v1/investigations", {});
    assert.equal(emptyInvestigation.status, 400);

    const unknownTicker = await post("/v1/investigations", { query: "NOTREALTOKENXYZ" });
    assert.equal(unknownTicker.status, 400);
    assert.match(unknownTicker.body.error, /mint address/);

    const emptyWatchlistItem = await post("/v1/watchlist", {});
    assert.equal(emptyWatchlistItem.status, 400);

    const invalidWatchlistId = await remove(`/v1/watchlist/${"x".repeat(121)}`);
    assert.equal(invalidWatchlistId.status, 400);

    const emptyAgentQuestion = await post("/v1/reports/wif/agent/ask", {});
    assert.equal(emptyAgentQuestion.status, 400);
  });

  test("agent and monitoring status endpoints respond", async () => {
    const agent = await get("/v1/agent/status");
    assert.equal(agent.status, 200);
    assert.equal(agent.body.data.evidenceOnly, true);
    assert.equal(agent.body.data.replacesVerification, false);
    assert.ok(["llm", "deterministic-evidence-summary"].includes(agent.body.data.mode));

    const monitoring = await get("/v1/monitoring/status");
    assert.equal(monitoring.status, 200);
    assert.equal(typeof monitoring.body.data.enabled, "boolean");
    assert.ok(Number.isFinite(monitoring.body.data.intervalMinutes));
  });

  test("monitoring preferences validate and persist in this server", async () => {
    const invalid = await put("/v1/monitoring/preferences", { pollingIntervalMinutes: 0 });
    assert.equal(invalid.status, 400);

    const updated = await put("/v1/monitoring/preferences", {
      pollingIntervalMinutes: 30,
      priceChangeAlertPct: 7,
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.pollingIntervalMinutes, 30);
    assert.equal(updated.body.data.priceChangeAlertPct, 7);

    const fetched = await get("/v1/monitoring/preferences");
    assert.equal(fetched.body.data.pollingIntervalMinutes, 30);

    await put("/v1/monitoring/preferences", { pollingIntervalMinutes: 15, priceChangeAlertPct: 5 });
  });

  test("watchlist add, list, and remove round-trip through the API", async () => {
    const added = await post("/v1/watchlist", { tokenId: "wif" });
    assert.equal(added.status, 200);
    assert.equal(added.body.data.tokenId, "wif");

    const listed = await get("/v1/watchlist");
    assert.ok(listed.body.data.some((item) => item.tokenId === "wif"));

    const removed = await remove("/v1/watchlist/wif");
    assert.equal(removed.status, 200);
    assert.equal(removed.body.data.removed, true);

    const afterRemoval = await get("/v1/watchlist");
    assert.equal(afterRemoval.body.data.some((item) => item.tokenId === "wif"), false);
  });

  test("developer overview documents agent and monitoring routes", async () => {
    const developer = await get("/v1/developer");
    assert.equal(developer.status, 200);
    const paths = developer.body.data.endpoints.map((endpoint) => endpoint.path);
    assert.ok(paths.includes("/v1/reports/:id/agent/ask"));
    assert.ok(paths.includes("/v1/monitoring/check"));
    assert.ok(paths.includes("/v1/monitoring/status"));
  });

  test("unknown API route returns structured 404", async () => {
    const missing = await get("/v1/does-not-exist");
    assert.equal(missing.status, 404);
    assert.equal(missing.body.code, "route_not_found");
    assert.equal(missing.body.meta.mode, "live");
  });
});
