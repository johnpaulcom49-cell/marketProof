import assert from "node:assert/strict";
import { test } from "node:test";
import { env } from "../config/env.js";
import {
  getPreferences,
  getProfile,
  listWatchlist,
  listWorkspaceKeys,
  persistenceStatus,
  resetMemoryStore,
  savePreferences,
  upsertProfile,
  upsertWatchlistItem,
} from "./supabase.service.js";
import { integrationStatusWithPersistence } from "./integrationStatus.service.js";

test("in-memory fallback separates workspace profiles, preferences, and watchlists", async () => {
  const previousEnabled = env.supabase.enabled;
  env.supabase.enabled = false;
  resetMemoryStore();
  try {
    await upsertProfile({ displayName: "Trader A" }, "workspace-a");
    await upsertProfile({ displayName: "Trader B" }, "workspace-b");
    await savePreferences({ pollingIntervalMinutes: 5 }, "workspace-a");
    await savePreferences({ pollingIntervalMinutes: 30 }, "workspace-b");
    await upsertWatchlistItem({ tokenId: "wif", mint: "mint-a" }, "workspace-a");
    await upsertWatchlistItem({ tokenId: "sol", mint: "mint-b" }, "workspace-b");

    assert.equal((await getProfile("workspace-a")).displayName, "Trader A");
    assert.equal((await getProfile("workspace-b")).displayName, "Trader B");
    assert.equal((await getPreferences("workspace-a")).pollingIntervalMinutes, 5);
    assert.equal((await getPreferences("workspace-b")).pollingIntervalMinutes, 30);
    assert.deepEqual((await listWatchlist("workspace-a")).map((item) => item.tokenId), ["wif"]);
    assert.deepEqual((await listWatchlist("workspace-b")).map((item) => item.tokenId), ["sol"]);
    assert.deepEqual((await listWorkspaceKeys()).sort(), ["workspace-a", "workspace-b"]);
  } finally {
    resetMemoryStore();
    env.supabase.enabled = previousEnabled;
  }
});

test("configured but unavailable Supabase fails instead of silently using memory", async () => {
  const previous = { ...env.supabase };
  try {
    env.supabase.enabled = true;
    env.supabase.url = "not-a-valid-url";
    env.supabase.serviceRoleKey = "test-placeholder";

    const persistence = persistenceStatus();
    assert.equal(persistence.mode, "unavailable");
    assert.equal(
      integrationStatusWithPersistence(persistence).find((item) => item.name === "Supabase").mode,
      "unavailable",
    );
    await assert.rejects(
      listWatchlist(),
      (error) => error.status === 503 && error.code === "persistence_unavailable",
    );
  } finally {
    Object.assign(env.supabase, previous);
  }
});
