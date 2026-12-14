/**
 * Live smoke test for a running MarketProof API.
 *
 * Usage:
 *   pnpm smoke          quick checks only (no upstream market calls)
 *   pnpm smoke:deep     also runs a real WIF investigation, agent ask and
 *                       monitoring check (uses upstream quota/cache)
 *
 * API_BASE env var overrides the default http://localhost:4000/api.
 */
const API_BASE = (process.env.API_BASE || "http://localhost:4000/api").replace(/\/$/, "");
const API_KEY = process.env.MARKETPROOF_API_KEY || "";
const deep = process.argv.includes("--deep");

let failures = 0;
function check(name, condition, detail = "") {
  console.log(`${condition ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!condition) failures += 1;
}

async function call(path, options = {}) {
  const { headers, ...requestOptions } = options;
  const response = await fetch(`${API_BASE}${path}`, {
    ...requestOptions,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(API_KEY ? { Authorization: `Bearer ${API_KEY}` } : {}),
      ...(headers || {}),
    },
    signal: AbortSignal.timeout(options.timeoutMs ?? 15000),
  });
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body };
}

const health = await call("/health");
check("health 200", health.status === 200 && health.body?.data?.status === "ok");

const meta = await call("/v1/meta");
check(
  "meta lists LLM + monitoring integrations",
  meta.status === 200 &&
    (meta.body?.data?.integrations || []).some((item) => item.name === "LLM Agent") &&
    (meta.body?.data?.integrations || []).some((item) => item.name === "Monitoring Scheduler"),
);

const catalog = await call("/v1/tokens/catalog");
check("catalog has registry tokens", catalog.status === 200 && Array.isArray(catalog.body?.data) && catalog.body.data.length >= 1);

const agentStatus = await call("/v1/agent/status");
check("agent status", agentStatus.status === 200 && agentStatus.body?.data?.evidenceOnly === true);

const monitoringStatus = await call("/v1/monitoring/status");
check(
  "monitoring status",
  monitoringStatus.status === 200 && typeof monitoringStatus.body?.data?.enabled === "boolean",
);

const badSearch = await call("/v1/tokens/search");
check("missing search query -> 400", badSearch.status === 400 && badSearch.body?.code === "bad_request");

const badAgent = await call("/v1/reports/wif/agent/ask", {
  method: "POST",
  body: JSON.stringify({}),
});
check("empty agent question -> 400", badAgent.status === 400);

if (deep) {
  const investigation = await call("/v1/investigations", {
    method: "POST",
    body: JSON.stringify({ query: "WIF" }),
    timeoutMs: 120000,
  });
  check(
    "WIF investigation returns real report",
    investigation.status === 200 &&
      investigation.body?.data?.symbol === "WIF" &&
      typeof investigation.body?.data?.priceUSD === "number" &&
      Array.isArray(investigation.body?.data?.verification?.findings),
    investigation.body?.data?.verificationStatus || investigation.body?.error || "",
  );

  const agent = await call("/v1/reports/wif/agent/ask", {
    method: "POST",
    body: JSON.stringify({ question: "Explain this report simply and say what is missing" }),
    timeoutMs: 120000,
  });
  check(
    "agent ask returns grounded sections",
    agent.status === 200 &&
      Array.isArray(agent.body?.data?.facts) &&
      Array.isArray(agent.body?.data?.observations) &&
      Array.isArray(agent.body?.data?.citedFindingIds),
    agent.body?.data?.mode || agent.body?.error || "",
  );

  const monitoring = await call("/v1/monitoring/check", {
    method: "POST",
    body: JSON.stringify({ ids: ["wif"] }),
    timeoutMs: 120000,
  });
  check(
    "monitoring check completes",
    monitoring.status === 200 && monitoring.body?.data?.checked >= 1,
    `changeAlerts=${monitoring.body?.data?.changeAlerts?.length ?? "?"}`,
  );
}

console.log(failures ? `\n${failures} check(s) failed` : "\nAll smoke checks passed");
process.exit(failures ? 1 : 0);
