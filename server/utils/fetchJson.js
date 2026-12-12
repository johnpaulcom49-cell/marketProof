import { env } from "../config/env.js";
import { HttpError } from "./httpError.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Fetch JSON with a hard timeout, bounded retries and no credential logging.
 * Only the URL pathname is included in errors — never query strings or headers.
 */
export async function fetchJson(url, options = {}) {
  const {
    headers = {},
    timeoutMs = env.requestTimeoutMs,
    retries = env.providerRetries,
    provider = "upstream",
    method = "GET",
    body,
  } = options;

  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const started = Date.now();

    try {
      const response = await fetch(url, {
        method,
        headers: {
          Accept: "application/json",
          "User-Agent": "MarketProof/0.1 (server-side verification)",
          ...(body ? { "Content-Type": "application/json" } : {}),
          ...headers,
        },
        body,
        signal: controller.signal,
      });

      const text = await response.text();
      let payload = null;
      if (text) {
        try {
          payload = JSON.parse(text);
        } catch {
          payload = null;
        }
      }

      if (response.ok) {
        return { payload, status: response.status, latencyMs: Date.now() - started, provider };
      }

      const retryAfterHeader = response.headers.get("retry-after");
      const retryAfter = retryAfterHeader ? Number(retryAfterHeader) : undefined;
      const message =
        payload?.status?.error_message ||
        payload?.error ||
        payload?.message ||
        `Upstream request failed with HTTP ${response.status}`;

      const error = new HttpError(
        response.status === 404 ? 404 : response.status === 429 ? 429 : 502,
        response.status === 404
          ? "upstream_not_found"
          : response.status === 429
            ? "upstream_rate_limited"
            : "upstream_error",
        message,
        { upstreamStatus: response.status },
        {
          expose: true,
          retryAfter,
          provider,
        },
      );

      lastError = error;

      const retryable = response.status === 429 || response.status >= 500;
      if (!retryable || attempt === retries) throw error;

      const wait = retryAfter
        ? Math.min(retryAfter * 1000, 3000)
        : Math.min(350 * 2 ** attempt, 2500);
      await sleep(wait);
    } catch (error) {
      if (error instanceof HttpError) {
        lastError = error;
        if (error.status !== 429 && error.status !== 502) throw error;
        continue;
      }
      lastError =
        error.name === "AbortError"
          ? new HttpError(504, "upstream_timeout", `${provider} timed out`, undefined, {
              expose: true,
              provider,
            })
          : new HttpError(502, "upstream_unreachable", `${provider} could not be reached`, undefined, {
              expose: true,
              provider,
            });
      if (attempt === retries) throw lastError;
      await sleep(Math.min(350 * 2 ** attempt, 2500));
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError;
}
