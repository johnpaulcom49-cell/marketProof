import assert from "node:assert/strict";
import express from "express";
import { test } from "node:test";
import { env } from "../config/env.js";
import { optionalApiKey } from "./apiKey.js";
import { errorHandler } from "./errorHandler.js";

const userId = "10c8ba3e-c958-4efe-a716-9f692babd5db";

test("Supabase sessions authenticate browser requests and isolate their workspace", async () => {
  const previous = {
    supabase: { ...env.supabase },
    requireApiKey: env.requireApiKey,
    developerApiKey: env.developerApiKey,
    fetch: globalThis.fetch,
  };
  let server;
  const requestedPaths = [];

  try {
    env.supabase.enabled = true;
    env.supabase.url = "https://marketproof-auth.test";
    env.supabase.serviceRoleKey = "test-service-role";
    env.requireApiKey = true;
    env.developerApiKey = "";
    globalThis.fetch = async (input, init) => {
      const requestUrl = new URL(input instanceof Request ? input.url : input);
      if (requestUrl.origin !== "https://marketproof-auth.test") {
        return previous.fetch(input, init);
      }
      const path = requestUrl.pathname;
      requestedPaths.push(path);
      if (path === "/auth/v1/user") {
        return new Response(JSON.stringify({ id: userId, email: "tester@example.com" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ message: "Invalid token" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    };

    const app = express();
    app.use(optionalApiKey);
    app.get("/", (req, res) =>
      res.json({ workspaceKey: req.workspaceKey, userId: req.user?.id || null }),
    );
    app.use(errorHandler);
    server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    const base = `http://127.0.0.1:${server.address().port}`;

    const authorized = await fetch(base, {
      headers: { Authorization: "Bearer header.payload.signature" },
    });
    const authorizedBody = await authorized.json();
    assert.equal(authorized.status, 200, `${JSON.stringify(authorizedBody)}; ${requestedPaths.join(",")}`);
    assert.deepEqual(authorizedBody, { workspaceKey: userId, userId });

    const unauthorized = await fetch(base);
    assert.equal(unauthorized.status, 401);
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    globalThis.fetch = previous.fetch;
    env.supabase.enabled = previous.supabase.enabled;
    env.supabase.url = previous.supabase.url;
    env.supabase.serviceRoleKey = previous.supabase.serviceRoleKey;
    env.requireApiKey = previous.requireApiKey;
    env.developerApiKey = previous.developerApiKey;
  }
});
