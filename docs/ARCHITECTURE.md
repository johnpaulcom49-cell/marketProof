# Architecture

## Objective

MarketProof verifies Solana token market data rather than only displaying it. The
workspace resolves a mint, reads the mint account from Solana JSON-RPC, fetches onchain
market data, cross-checks the signals, and returns a structured report with explicit
evidence. The frontend consumes that contract directly; there is no alternate sample
branch in live flows.

## Runtime shape

```text
Browser (React/Vite)
  └─ pages / components
      └─ src/services/api.js            ← the only data seam
          └─ Express /api/v1/*           (VITE_API_URL, default localhost:4000)

Express (server/)
  └─ routes/api.js
      └─ controllers/*                   validation, HTTP shape
          └─ services/investigation      orchestration + scoring
              ├─ services/solana         getAccountInfo, getTokenSupply
              ├─ services/onchain        CoinGecko onchain / GeckoTerminal
              ├─ services/report         report + quote builders
              ├─ services/cache          TTL cache, stale-on-error, single-flight
              └─ services/supabase       persistence (memory only when unconfigured)
  └─ middleware/*                        CORS, helmet, request ids, rate limits,
                                         API keys, zod validation, error handler
```

`src/services/api.js` is the contract between UI and data. Page components never
import the sample dataset directly. `src/data/sampleTokens.js` is used only by the
labelled landing-page preview.

## Market data providers

1. **CoinGecko onchain (primary)** — used when `COINGECKO_API_KEY` is set. The plan
   tier is explicit: the default is Demo (`COINGECKO_API_TIER=demo`); set
   `COINGECKO_API_TIER=pro` for paid keys so the correct host and header are used. The
   key is sent server-side only.
2. **GeckoTerminal keyless (fallback)** — `https://api.geckoterminal.com/api/v2`,
   which exposes the same JSON:API onchain resources as CoinGecko onchain. Used when no
   CoinGecko key is configured, or when the primary returns an auth/availability
   failure. The answering source is recorded in `provider.onchain`.
3. **Solana JSON-RPC** — `getAccountInfo` (`jsonParsed`) and `getTokenSupply` for mint
   decimals, supply and mint/freeze authorities.

Responses are cached with per-resource TTLs. A stale cached value may be returned when
an upstream call fails, and the report is marked `provider.stale`. A `429` never
produces a fabricated price.

## Frontend structure

- **Layouts** — `PublicLayout` (marketing) and `AppLayout` (sidebar, topbar, mobile
  drawer, search, live-data indicator).
- **State** — `AppContext` owns the watchlist, recent investigations, display currency,
  alert thresholds and profile. It persists to `localStorage` and syncs watchlist,
  profile and monitoring preferences to the API on a best-effort basis.
- **Styling** — Tailwind v4 theme in `src/styles/index.css`; dark charcoal surfaces,
  mint accent, restrained motion with `prefers-reduced-motion` support.
- **Empty states** — loading, error, not-found and rate-limit states exist for the
  primary flows.

## API contract

All successful responses use:

```json
{
  "data": {},
  "meta": {
    "mode": "live",
    "dataMode": "live",
    "requestId": "…",
    "generatedAt": "2026-12-12T09:14:00.000Z"
  }
}
```

Errors use HTTP status codes and:

```json
{
  "error": "Human-readable message",
  "code": "machine_readable_code",
  "details": {},
  "meta": { "mode": "live", "requestId": "…" }
}
```

Every response carries `X-Request-Id`. `/api/health` is public; when
`REQUIRE_API_KEY=1`, all other routes require a bearer key.

### Endpoints

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/health` | Service, integration and persistence status |
| GET | `/api/v1/meta` | Integrations, limits and configuration |
| GET | `/api/v1/tokens/catalog` | Canonical registry identities |
| GET | `/api/v1/tokens/search?q=` | Registry + onchain pool search |
| GET | `/api/v1/tokens/:token` | Full report for id, ticker or mint |
| GET | `/api/v1/tokens/:token/info` | Market info + Solana mint account |
| GET | `/api/v1/tokens/:token/pools` | Top liquidity pools |
| GET | `/api/v1/pools/:address` | Pool detail |
| GET | `/api/v1/pools/:address/ohlcv/:timeframe` | Pool OHLCV candles |
| POST | `/api/v1/investigations` | Run an investigation |
| GET | `/api/v1/investigations` | Stored investigations |
| GET | `/api/v1/investigations/:id` | Latest stored investigation |
| GET | `/api/v1/reports` | Latest stored reports |
| GET | `/api/v1/reports/:id` | Latest report for a token |
| GET | `/api/v1/watchlist` | Stored watchlist |
| POST | `/api/v1/watchlist` | Add a token |
| DELETE | `/api/v1/watchlist/:tokenId` | Remove a token |
| GET | `/api/v1/watchlist/quotes?ids=` | Cached quote snapshots |
| GET | `/api/v1/monitoring/alerts` | Finding alerts plus persisted change alerts |
| GET | `/api/v1/monitoring/status` | Scheduler status, interval and last run |
| GET | `/api/v1/monitoring/runs` | Recent monitoring run records |
| POST | `/api/v1/monitoring/check` | Run watchlist investigations and diff snapshots |
| GET/PUT | `/api/v1/monitoring/preferences` | Polling interval and alert thresholds |
| GET | `/api/v1/agent/status` | Agent mode (LLM or deterministic evidence summary) |
| POST | `/api/v1/reports/:id/agent/ask` | Evidence-grounded report explanation |
| POST | `/api/v1/agent/ask` | Investigate a token and ask about its findings |
| POST | `/api/v1/monitoring/check` | Re-check selected tokens |
| GET | `/api/v1/dashboard` | Stored reports, alerts, recent investigations |
| GET | `/api/v1/developer` | API overview and key management |
| GET/PUT | `/api/v1/profile` | Workspace profile |

## Report model

A report object contains:

- identity: `id`, `symbol`, `name`, `mint`, `decimals`
- market snapshot: `priceUSD`, `change24h`, `volume24hUSD`, `liquidityUSD`,
  `marketCapUSD`, `holders` (`null` when the provider does not supply it)
- verdict: `verdict` (overall classification label), `verificationStatus`,
  `confidence` (evidence confidence), `summary`
- `verification`: the authoritative engine result from
  `server/services/verification/` — module summaries for identity, price, liquidity,
  activity and data completeness, plus `findings[]`, `completeness`, `thresholds`,
  `warnings` and `limitations` (see `docs/VERIFICATION.md`)
- `findings[]`: traceable classified findings (`verified`, `attention_required`,
  `warning`, `not_enough_data`, `not_checked`) with evidence and timestamps
- `completeness`: completed/failed/could-not-perform counts, coverage, missing
  fields, sources used and provider errors
- `score`: compatibility finding balance only — not a trust score
- `categories[]`: compatibility module summaries with classification/coverage
- `checks[]`: legacy view of findings with `classification` plus
  `status` (`pass`/`warn`/`fail`), `source`, `observed`, `expected` and `time`
- `sources[]`: price observations returned by one provider snapshot (same-upstream
  pool dispersion is not independent verification)
- `priceHistory[]`: hourly OHLCV candles from the deepest pool
- `onchain`: blockchain facts — decimals, supply and mint/freeze authorities
- `provider`: answering upstream, cache state and partial-error details

Verification is evidence-driven and modular: identity separates Solana RPC facts from
external metadata; price calculates freshness and cross-pool dispersion from actual
returned values; liquidity measures returned-reserve distribution/concentration
without a universal USD threshold or slippage claim; activity uses returned
volume/buy-sell data and robust candle baselines without labelling unusual activity as
manipulation. Missing responses are classified as not enough data/not checked, never
as token failures, and are never filled with estimates.

## Agent and monitoring

`server/services/agent.service.js` explains a report from a compact evidence packet
(token metrics, module summaries, classified findings, completeness, thresholds,
sources and limitations). With `LLM_API_KEY`/`LLM_MODEL` configured it calls an
OpenAI-compatible Chat Completions endpoint server-side, requires structured
sections (facts, observations, possible explanations, uncertainty, suggested checks),
validates cited finding IDs and numeric claims against the packet, and falls back to a
deterministic evidence summary when the model is unavailable or ungrounded. The agent
never fetches market data, never replaces verification, and its key is never exposed
to the frontend.

`server/services/monitoring.service.js` periodically (workspace polling interval,
default 15 minutes) re-investigates watchlist tokens, diffs each new snapshot against
the previous stored snapshot, and persists change alerts for price/liquidity/volume
moves, staleness, dispersion increases, buy/sell shifts, worsened verification status
and new attention findings. Runs and alerts are stored in Supabase when configured
and available, or in bounded memory when Supabase is not configured. Manual checks use the same cycle. The
scheduler is guarded against overlapping runs and stops on shutdown.

## Persistence

Supabase tables (see `server/supabase/schema.sql`):

- `profiles`
- `investigations` and `verification_findings`
- `watchlists`
- `monitoring_preferences`
- `monitoring_runs` and `monitoring_alerts`
- `developer_api_keys` (SHA-256 hashes only)

All write paths go through the service role on the server. Row-level security is
enabled for future per-user access. When Supabase is not configured, a bounded
in-memory store keeps the same interface and the active mode is reported by `/health`
and `/v1/meta`.
If Supabase is configured but unavailable, persistence operations fail explicitly
instead of silently substituting in-memory writes.

## Security

- Credentials and service-role keys stay server-side; `.env.example` holds placeholders.
- `helmet`, explicit CORS origins, JSON body limits and request timeouts.
- Zod validation on params, query strings and bodies.
- Per-route rate limits with `Retry-After` on `429`.
- Bearer API keys are required by default in production; developer keys are stored hashed and shown once.
- Structured logging with redacted errors and a request id per call.

## Quality rules

- Every live value comes from a real response. Missing fields are `null`, not invented.
- The landing preview is the only sample dataset and stays visibly labelled.
- Empty, loading, error and not-found states exist for the main flows.
- Tables scroll horizontally on small screens rather than collapsing meaning.
- Motion is subtle and respects reduced-motion preferences.
