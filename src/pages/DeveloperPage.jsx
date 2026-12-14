import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Code2,
  KeyRound,
  Server,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { Card, PageHeader } from "../components/ui.jsx";
import CodeBlock from "../components/developer/CodeBlock.jsx";
import { API_BASE, getMeta, getReport } from "../services/api.js";
import usePageTitle from "../lib/usePageTitle.js";

const ENDPOINTS = [
  {
    method: "GET",
    path: "/v1/tokens/search",
    title: "Search tokens",
    description: "Find registry tokens and live onchain pool matches.",
    params: "q — string, required. Ticker, name or mint address.",
    returns: "Array of token summaries with price, verification status and completeness.",
  },
  {
    method: "GET",
    path: "/v1/tokens/:token",
    title: "Token snapshot",
    description: "Full evidence-backed snapshot for a token or mint.",
    params: "token — registry id, ticker or Solana mint address.",
    returns: "Report object with categories, checks, sources and OHLCV.",
  },
  {
    method: "GET",
    path: "/v1/tokens/:token/pools",
    title: "Liquidity pools",
    description: "Top onchain pools holding the token.",
    params: "token, optional page and sort.",
    returns: "Pool array with reserves, volume and 24h transactions.",
  },
  {
    method: "GET",
    path: "/v1/pools/:address/ohlcv/:timeframe",
    title: "Pool OHLCV",
    description: "Candles for a pool instead of a token.",
    params: "address, timeframe (minute|hour|day), aggregate, limit.",
    returns: "Candle array with open/high/low/close/volume.",
  },
  {
    method: "POST",
    path: "/v1/investigations",
    title: "Run an investigation",
    description: "Resolve a token and produce a fresh evidence report.",
    params: "query — string, required. Ticker or mint address.",
    returns: "Full report object; persistence status is included and storage errors are explicit.",
  },
  {
    method: "GET",
    path: "/v1/reports/:id",
    title: "Retrieve a report",
    description: "Latest report for a token id or mint.",
    params: "id — string, required. Token id, ticker or mint.",
    returns: "Stored report object. Returns 404 when unresolved.",
  },
  {
    method: "GET",
    path: "/v1/watchlist/quotes",
    title: "Watchlist quotes",
    description: "Cached quote snapshots for a set of token ids.",
    params: "ids — comma-separated token ids or mints.",
    returns: "Array of token summaries.",
  },
  {
    method: "GET",
    path: "/v1/monitoring/alerts",
    title: "Monitoring alerts",
    description: "Finding alerts plus persisted snapshot-change alerts.",
    params: "ids — optional comma-separated token ids. Scope: monitoring:read when keyed.",
    returns: "Alert array with severity, previous/current values and evidence finding IDs.",
  },
  {
    method: "GET",
    path: "/v1/monitoring/status",
    title: "Monitoring status",
    description: "Scheduler enabled state, polling interval and last run.",
    params: "No parameters.",
    returns: "Status object with intervalMinutes, running flag, lastRun and nextRunAt.",
  },
  {
    method: "POST",
    path: "/v1/monitoring/check",
    title: "Run monitoring now",
    description: "Re-investigate watchlist tokens (or supplied ids) and diff against previous snapshots.",
    params: "ids — optional array of token ids/mints; a run checks at most 12 tokens. Scope: monitoring:write when keyed.",
    returns: "Reports, failures, change alerts and the run record. 409 when a cycle is already running.",
  },
  {
    method: "GET",
    path: "/v1/agent/status",
    title: "Agent status",
    description: "Whether explanations use an LLM or the deterministic evidence summary.",
    params: "No parameters.",
    returns: "Mode, provider and model name (never credentials).",
  },
  {
    method: "POST",
    path: "/v1/reports/:id/agent/ask",
    title: "Ask about a report",
    description: "Evidence-grounded explanation of a fresh/cached investigation. Scope: agent:ask when keyed.",
    params: "question — string, required (max 1000). history — optional last user/assistant messages (max 8).",
    returns: "Structured answer: facts, observations, possible explanations, uncertainty, suggested checks and cited findings.",
  },
  {
    method: "POST",
    path: "/v1/agent/ask",
    title: "Investigate and ask",
    description: "Run an investigation for a token, then answer from its verification evidence.",
    params: "query or tokenId, question, optional history. Scope: agent:ask when keyed.",
    returns: "Same structured agent answer plus the refreshed report summary context.",
  },
];

const SCHEMA = [
  ["id / symbol / name", "string", "Stable token id and display identity."],
  ["mint", "string", "Canonical Solana mint address."],
  ["priceUSD / change24h", "number | null", "Latest observed price; null when unavailable."],
  ["volume24hUSD / liquidityUSD", "number | null", "Aggregated from onchain pool data."],
  ["verification", "object", "Engine result: modules, findings, completeness, thresholds, sources and timestamps."],
  ["findings[]", "array", "Traceable findings with classification, evidence, observedAt and limitations."],
  ["completeness", "object", "Completed/failed/could-not-perform counts, coverage, missing fields and sources used."],
  ["score", "number", "Compatibility finding balance only (verified=1, warning=0.5, attention=0). Not a trust score."],
  ["verdict / confidence", "string", "Overall classification label and evidence confidence (High/Medium/Low)."],
  ["categories[]", "array", "Compatibility summaries by module with classification and coverage."],
  ["checks[]", "array", "Legacy view of findings: classification, status, source, observed, expected, time."],
  ["sources[]", "array", "Price observations from one provider snapshot; same-upstream pools are not independent verification."],
  ["priceHistory[]", "array", "Hourly candles from the deepest pool."],
  ["onchain", "object", "Blockchain facts: Solana mint decimals, supply and authorities. Name/symbol remain external metadata."],
  ["provider", "object", "Which upstream answered, cache state and partial errors."],
  ["agent.facts / observations", "array", "Agent answer sections grounded in cited verification findings."],
  ["agent.possibleExplanations", "array", "Labelled hypotheses only — never presented as established causes."],
  ["agent.uncertainty / missingInformation", "array", "Completeness gaps and limitations the agent must surface."],
  ["monitoring alerts[]", "array", "Change alerts with kind, severity, previousValue, currentValue, changePct and evidence."],
];

const TOC = [
  ["overview", "Overview"],
  ["authentication", "Authentication"],
  ["endpoints", "Endpoints"],
  ["schema", "Report schema"],
  ["response", "Example response"],
  ["limits", "Rate limits"],
  ["errors", "Errors"],
  ["local", "Run locally"],
];

function MethodBadge({ method }) {
  const post = method === "POST";
  return (
    <span
      className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wide ${
        post
          ? "border border-amber-warn/25 bg-amber-warn/10 text-amber-warn"
          : "border border-mint-400/25 bg-mint-400/10 text-mint-300"
      }`}
    >
      {method}
    </span>
  );
}

function DocSection({ id, title, description, children }) {
  return (
    <section id={id} className="scroll-mt-24">
      <h2 className="text-base font-semibold tracking-tight text-paper">{title}</h2>
      {description && <p className="mt-1 text-xs leading-relaxed text-muted">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

const EXAMPLE_KEYS = [
  "id",
  "symbol",
  "name",
  "mint",
  "priceUSD",
  "change24h",
  "volume24hUSD",
  "liquidityUSD",
  "marketCapUSD",
  "score",
  "verdict",
  "confidence",
  "updatedMinsAgo",
  "generatedAt",
];

export default function DeveloperPage() {
  usePageTitle("Developer API");
  const [meta, setMeta] = useState(null);
  const [example, setExample] = useState({ status: "loading", report: null, error: null });

  useEffect(() => {
    let active = true;
    getMeta()
      .then((result) => {
        if (active) setMeta(result);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    getReport("wif")
      .then((report) => {
        if (!active) return;
        setExample(
          report
            ? { status: "ready", report, error: null }
            : { status: "empty", report: null, error: null },
        );
      })
      .catch((error) => {
        if (active) setExample({ status: "error", report: null, error: error.message });
      });
    return () => {
      active = false;
    };
  }, []);

  const exampleResponse = useMemo(() => {
    if (!example.report) return null;
    const source = example.report;
    const payload = { mode: "live", data: {} };
    for (const key of EXAMPLE_KEYS) payload.data[key] = source[key] ?? null;
    payload.data.categories = (source.categories || []).slice(0, 2);
    payload.data.checks = (source.checks || []).slice(0, 3).map((check) => ({
      id: check.id,
      module: check.module,
      name: check.name,
      classification: check.classification,
      classificationLabel: check.classificationLabel,
      status: check.status,
      source: check.source,
      observed: check.observed,
      expected: check.expected,
      observedAt: check.observedAt,
    }));
    payload.data.sources = (source.sources || []).slice(0, 2);
    payload.data.verification = source.verification
      ? {
          version: source.verification.version,
          overallStatus: source.verification.overallStatus,
          overallStatusLabel: source.verification.overallStatusLabel,
          collectedAt: source.verification.collectedAt,
          completeness: {
            completed: source.verification.completeness?.completed,
            failed: source.verification.completeness?.failed,
            couldNotPerform: source.verification.completeness?.couldNotPerform,
            coveragePct: source.verification.completeness?.coveragePct,
            missingFields: source.verification.completeness?.missingFields,
          },
          thresholds: source.verification.thresholds,
        }
      : null;
    payload.data.provider = source.provider || null;
    return JSON.stringify(payload, null, 2);
  }, [example]);

  const requestExample = `curl "${API_BASE}/v1/reports/wif" \\
  -H "Accept: application/json"
# Production requires authentication: Supabase session for the browser,
# or Authorization: Bearer $MARKETPROOF_API_KEY for external clients.`;

  const investigateExample = `curl -X POST "${API_BASE}/v1/investigations" \\
  -H "Content-Type: application/json" \\
  -d '{"query":"WIF"}'`;

  const agentExample = `curl -X POST "${API_BASE}/v1/reports/wif/agent/ask" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer $MARKETPROOF_API_KEY" \\
  -d '{"question":"Why was liquidity flagged, and what data is missing?"}'
# Scope required when keyed: agent:ask. The agent explains findings only;
# it never fetches prices or replaces the verification engine.`;

  const monitoringExample = `curl -X POST "${API_BASE}/v1/monitoring/check" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer $MARKETPROOF_API_KEY" \\
  -d '{"ids":["wif","jup"]}'
# Scope required when keyed: monitoring:write.
# Scheduled runs use the workspace polling interval. Change alerts persist when the configured
# storage is available; failures are reported rather than silently treated as saved.`;

  const limits = meta?.limits || { general: 120, investigation: 15, quotes: 30, agent: 20, windowMs: 60000 };
  const apiKeyRequired = meta?.authenticationRequired ?? meta?.apiKeyRequired ?? false;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Developer platform"
        title="MarketProof API"
        description="Turn market-data verification into a structured report your product or agent can act on. Every response is built from live Solana RPC and onchain market data."
        actions={
          <Link
            to="/app/investigate"
            className="inline-flex items-center gap-1.5 rounded-md bg-mint-400 px-3.5 py-2 text-sm font-semibold text-ink-950 transition hover:bg-mint-300"
          >
            Try the workflow <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        }
      />

      <Card className="grid gap-px overflow-hidden bg-line-soft sm:grid-cols-3">
        <div className="bg-ink-850 px-5 py-4">
          <p className="text-[10px] font-semibold tracking-[0.12em] text-faint uppercase">Base URL</p>
          <p className="mt-1.5 font-mono text-xs break-all text-paper">{API_BASE}</p>
        </div>
        <div className="bg-ink-850 px-5 py-4">
          <p className="text-[10px] font-semibold tracking-[0.12em] text-faint uppercase">Data mode</p>
          <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-paper">
            <span className="h-1.5 w-1.5 rounded-full bg-mint-400" aria-hidden />
            Live onchain
          </p>
        </div>
        <div className="bg-ink-850 px-5 py-4">
          <p className="text-[10px] font-semibold tracking-[0.12em] text-faint uppercase">Version</p>
          <p className="mt-1.5 font-mono text-xs text-paper">v1 · 0.2.0</p>
        </div>
      </Card>

      <div className="grid gap-10 lg:grid-cols-[180px_1fr]">
        <nav aria-label="API documentation" className="no-print hidden lg:block">
          <div className="sticky top-24">
            <p className="text-[10px] font-semibold tracking-[0.14em] text-faint uppercase">
              On this page
            </p>
            <ul className="mt-3 space-y-1">
              {TOC.map(([id, label]) => (
                <li key={id}>
                  <a
                    href={`#${id}`}
                    className="block rounded px-2 py-1 text-xs text-muted transition hover:bg-ink-900 hover:text-paper"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
            <div className="mt-5 rounded-md border border-line-soft bg-ink-900 p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-paper">
                <BookOpen className="h-3.5 w-3.5 text-mint-400" aria-hidden /> Report format
              </p>
              <p className="mt-1 text-[10px] leading-relaxed text-faint">
                One object carries identity, scoring, evidence and source comparison.
              </p>
            </div>
          </div>
        </nav>

        <div className="min-w-0 space-y-9">
          <DocSection
            id="overview"
            title="Overview"
            description="One investigation returns a versioned JSON report. Use it to gate a trade, explain a price to a user, or feed a monitoring agent."
          >
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                { icon: ShieldCheck, title: "Evidence first", body: "Every finding is classified and traceable to returned evidence." },
                { icon: Server, title: "Single report shape", body: "The same object powers UI and API." },
                { icon: Code2, title: "Agent friendly", body: "Stable ids and explicit confidence." },
              ].map((item) => (
                <div key={item.title} className="rounded-md border border-line-soft bg-ink-850 p-4">
                  <item.icon className="h-4 w-4 text-mint-400" aria-hidden />
                  <p className="mt-2.5 text-xs font-semibold text-paper">{item.title}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted">{item.body}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-md border border-line-soft bg-ink-850">
              <div className="flex items-center justify-between border-b border-line-soft px-4 py-2.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-paper">
                  <KeyRound className="h-3.5 w-3.5 text-faint" aria-hidden /> Authentication
                </span>
                <span className="font-mono text-[10px] text-faint">
                  {apiKeyRequired ? "authentication required" : "open + rate limited"}
                </span>
              </div>
              <p className="px-4 py-3 text-xs leading-relaxed text-muted">
                {apiKeyRequired
                  ? "Browser users sign in with Supabase. External clients send a scoped bearer API key on each request."
                  : "Public read endpoints are open and rate limited. Production requires authentication; developer API keys are for external clients."}
              </p>
            </div>
          </DocSection>

          <DocSection
            id="authentication"
            title="Authentication"
            description="Production requests use a workspace API key. Never expose a key in client-side code."
          >
            <CodeBlock
              label="Request header"
              code={`Authorization: Bearer $MARKETPROOF_API_KEY
X-Request-Id: 8f2c1a6e-...  # optional, echoed in responses`}
            />
          </DocSection>

          <DocSection
            id="endpoints"
            title="Endpoints"
            description="All responses follow { data, meta } and use UTF-8 JSON. Timestamps are ISO 8601 UTC."
          >
            <div className="grid gap-3 sm:grid-cols-2">
              {ENDPOINTS.map((endpoint) => (
                <div key={endpoint.path} className="rounded-md border border-line-soft bg-ink-850">
                  <div className="flex flex-wrap items-center gap-2 border-b border-line-soft px-4 py-2.5">
                    <MethodBadge method={endpoint.method} />
                    <code className="font-mono text-[11px] break-all text-paper">{endpoint.path}</code>
                  </div>
                  <div className="px-4 py-3">
                    <p className="text-xs font-semibold text-paper">{endpoint.title}</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-muted">
                      {endpoint.description}
                    </p>
                    <dl className="mt-2.5 space-y-1.5 border-t border-line-soft pt-2.5 text-[10px]">
                      <div className="flex gap-2">
                        <dt className="w-12 shrink-0 text-faint">Params</dt>
                        <dd className="text-muted">{endpoint.params}</dd>
                      </div>
                      <div className="flex gap-2">
                        <dt className="w-12 shrink-0 text-faint">Returns</dt>
                        <dd className="text-muted">{endpoint.returns}</dd>
                      </div>
                    </dl>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 grid gap-3 lg:grid-cols-2">
              <CodeBlock label="cURL · fetch report" code={requestExample} />
              <CodeBlock label="cURL · run investigation" code={investigateExample} />
              <CodeBlock label="cURL · ask the evidence agent" code={agentExample} />
              <CodeBlock label="cURL · run monitoring check" code={monitoringExample} />
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-faint">
              Authentication: when <code>REQUIRE_API_KEY=1</code>, send{" "}
              <code>Authorization: Bearer &lt;key&gt;</code> on every <code>/v1</code> request
              except <code>/health</code>. Scopes are enforced for keyed access:{" "}
              <code>reports:read</code>, <code>tokens:read</code>, <code>monitoring:read</code>,{" "}
              <code>monitoring:write</code>, <code>agent:ask</code>. Keys are issued server-side
              and only SHA-256 hashes are stored; never put a key in browser code.
            </p>
          </DocSection>

          <DocSection
            id="schema"
            title="Report schema"
            description="The report is the canonical unit. Keep the object intact when storing or forwarding it."
          >
            <div className="overflow-hidden rounded-md border border-line-soft bg-ink-850">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-left">
                  <thead>
                    <tr className="border-b border-line-soft text-[10px] font-semibold tracking-[0.12em] text-faint uppercase">
                      <th className="px-4 py-2.5">Field</th>
                      <th className="px-4 py-2.5">Type</th>
                      <th className="px-4 py-2.5">Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SCHEMA.map(([field, type, description]) => (
                      <tr key={field} className="border-b border-line-soft/70 last:border-0">
                        <td className="px-4 py-2.5 font-mono text-[11px] whitespace-nowrap text-mint-300">
                          {field}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[10px] whitespace-nowrap text-faint">
                          {type}
                        </td>
                        <td className="px-4 py-2.5 text-[11px] leading-relaxed text-muted">
                          {description}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </DocSection>

          <DocSection
            id="response"
            title="Example response"
            description="Loaded live from the API for WIF. Values change with the market."
          >
            {exampleResponse ? (
              <CodeBlock label="application/json · live 200 OK" code={exampleResponse} />
            ) : (
              <div className="rounded-md border border-line-soft bg-ink-850 px-4 py-6 text-xs leading-relaxed text-muted">
                {example.status === "loading" && "Loading a live example report from the API…"}
                {example.status === "error" &&
                  `Example report unavailable: ${example.error}. Start the API with pnpm dev:api and reload.`}
                {example.status === "empty" && "No example report available for WIF yet."}
              </div>
            )}
          </DocSection>

          <DocSection
            id="limits"
            title="Rate limits"
            description="Enforced by the running API for each client and window."
          >
            <div className="grid gap-3 sm:grid-cols-4">
              {[
                ["Standard", limits.general, "requests / window"],
                ["Investigations", limits.investigation, "requests / window"],
                ["Quotes", limits.quotes, "requests / window"],
                ["Agent", limits.agent ?? 20, "requests / window"],
              ].map(([label, value, unit]) => (
                <div key={label} className="rounded-md border border-line-soft bg-ink-850 p-4">
                  <p className="text-[10px] font-semibold tracking-[0.12em] text-faint uppercase">
                    {label}
                  </p>
                  <p className="mt-1.5 text-xl font-semibold text-paper tabular-nums">{value}</p>
                  <p className="text-[10px] text-faint">{unit}</p>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[10px] text-faint">
              Window: {Math.round((limits.windowMs || 60000) / 1000)} seconds. Rate-limited
              responses include <code>Retry-After</code>.
            </p>
          </DocSection>

          <DocSection id="errors" title="Errors" description="Errors return a machine-readable code and a human message.">
            <div className="overflow-hidden rounded-md border border-line-soft bg-ink-850">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-line-soft text-[10px] font-semibold tracking-[0.12em] text-faint uppercase">
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Meaning</th>
                    <th className="px-4 py-2.5">When</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["200", "OK", "Request completed."],
                    ["400", "Bad request", "Missing or malformed query parameter."],
                    ["401", "Unauthorized", "Missing or invalid API key."],
                    ["404", "Not found", "Token or report does not exist."],
                    ["429", "Rate limited", "Retry after the interval in Retry-After."],
                    ["500", "Internal error", "Unexpected server failure."],
                  ].map(([status, meaning, when]) => (
                    <tr key={status} className="border-b border-line-soft/70 last:border-0">
                      <td className="px-4 py-2.5 font-mono text-[11px] text-paper">{status}</td>
                      <td className="px-4 py-2.5 text-[11px] text-paper">{meaning}</td>
                      <td className="px-4 py-2.5 text-[11px] text-muted">{when}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </DocSection>

          <DocSection
            id="local"
            title="Run locally"
            description="The frontend and the API run side by side against live data."
          >
            <CodeBlock
              label="Terminal"
              code={`pnpm install
pnpm dev:api    # API: http://localhost:4000/api
pnpm dev        # frontend: http://localhost:5173

# Optional: point the frontend at a different API
# VITE_API_URL=http://localhost:4000/api pnpm dev`}
            />
            <div className="mt-3 flex items-start gap-2.5 rounded-md border border-line-soft bg-ink-900 px-4 py-3">
              <Terminal className="mt-0.5 h-3.5 w-3.5 shrink-0 text-faint" aria-hidden />
              <p className="text-[11px] leading-relaxed text-muted">
                Server credentials live in <code className="font-mono text-paper">server/.env</code>.
                When no CoinGecko key is present the API uses CoinGecko&apos;s keyless
                GeckoTerminal onchain API and labels the source in every response.
              </p>
            </div>
          </DocSection>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-soft pt-5">
            <p className="text-[11px] text-faint">API contract v1 · 0.2.0</p>
            <Link
              to="/app/settings#data-sources"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-mint-300 transition hover:text-mint-200"
            >
              View integration status <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
