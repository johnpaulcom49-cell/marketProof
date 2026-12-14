# MarketProof

Evidence-backed verification for Solana token market data. MarketProof resolves a
Solana mint, reads the mint account directly from Solana JSON-RPC, retrieves onchain
market data from CoinGecko, and produces an evidence-backed report covering identity,
price freshness, liquidity, trading activity and cross-source consistency.

The React app and the Express API are both live. Market figures in the workspace are
fetched from onchain sources; only the landing-page preview is labelled sample data.

## Stack

- React 19 + Vite
- Tailwind CSS v4
- Recharts
- React Router
- Node.js + Express (JavaScript)
- CoinGecko onchain API (CoinGecko key optional; keyless GeckoTerminal fallback)
- Solana JSON-RPC
- Supabase Auth and workspace persistence (in-memory fallback for local development)

## Run locally

Requirements: Node.js 20+ and pnpm.

```bash
pnpm install

# 1. API — http://localhost:4000/api
cp server/.env.example server/.env   # optional; sensible defaults apply
pnpm dev:api

# 2. Frontend — http://localhost:5173
pnpm dev
```

The frontend defaults to `http://localhost:4000/api`. Override it with
`VITE_API_URL` (see [Deployment](DEPLOYMENT.md)).

If no CoinGecko key is configured, the API uses CoinGecko's keyless GeckoTerminal
onchain endpoints and labels that source in `meta`. Without Supabase credentials the
API uses a bounded in-process store and reports the active persistence mode.
If configured Supabase storage is unavailable, persistence requests return an
explicit error instead of being presented as successfully saved to memory.

> Public GeckoTerminal endpoints are aggressively rate limited. Responses are cached
> with stale-on-error fallback; a `429` from upstream never fabricates a price.

Build and lint:

```bash
pnpm build
pnpm lint
pnpm test        # unit + offline HTTP integration tests (node:test, no network)
pnpm smoke       # live API smoke checks against a running API
pnpm smoke:deep  # + real WIF investigation, agent ask and monitoring check
```

For production smoke checks, set `API_BASE` and `MARKETPROOF_API_KEY` to the
deployed API URL and a scoped developer key.

Production deployment (Docker API + static frontend, Supabase, env vars):
see [DEPLOYMENT.md](DEPLOYMENT.md). Hackathon walkthrough: [docs/DEMO.md](docs/DEMO.md).

## Pages

| Route | Page | Purpose |
| --- | --- | --- |
| `/` | Landing | Product explanation, verification flow, labelled sample report, audiences |
| `/app` | Dashboard | Watchlist overview, stored reports, alerts, recent history, integrations |
| `/app/investigate` | Investigation | Resolve a token and run the live evidence pipeline |
| `/app/report/:tokenId` | Report | Verification findings, completeness, chart and price observations |
| `/app/watchlist` | Watchlist | Live quotes, quality breakdown and relevant alerts |
| `/app/developer` | API docs | Endpoint contract, schema and a live example response |
| `/app/settings` | Settings | Profile, currency, alert thresholds, integration status |

## API

All responses use `{ "data": ..., "meta": ... }`; errors use
`{ "error", "code", "details", "meta" }` with an `X-Request-Id` header.

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/health` | Service, integration and persistence status (always public) |
| GET | `/api/v1/meta` | Integrations, limits and configuration |
| GET | `/api/v1/tokens/catalog` | Canonical registry identities |
| GET | `/api/v1/tokens/search?q=` | Registry + onchain pool search |
| GET | `/api/v1/tokens/:token` | Full evidence report (id, ticker or mint) |
| GET | `/api/v1/tokens/:token/pools` | Top liquidity pools |
| GET | `/api/v1/pools/:address` | Pool detail |
| GET | `/api/v1/pools/:address/ohlcv/:timeframe` | Pool OHLCV candles |
| POST | `/api/v1/investigations` | Run an investigation for `{ "query": "WIF" }` |
| GET | `/api/v1/reports/:id` | Latest report for a token |
| GET | `/api/v1/watchlist` | Stored watchlist |
| POST | `/api/v1/watchlist` | Add a token |
| DELETE | `/api/v1/watchlist/:tokenId` | Remove a token |
| GET | `/api/v1/watchlist/quotes?ids=` | Cached quote snapshots |
| GET | `/api/v1/monitoring/alerts` | Finding alerts plus persisted change alerts |
| GET | `/api/v1/monitoring/status` | Scheduler status and last run |
| GET | `/api/v1/monitoring/runs` | Recent monitoring run records |
| POST | `/api/v1/monitoring/check` | Run watchlist investigations now and diff snapshots |
| PUT | `/api/v1/monitoring/preferences` | Update polling interval and alert thresholds |
| GET | `/api/v1/agent/status` | Agent mode (LLM or deterministic evidence summary) |
| POST | `/api/v1/reports/:id/agent/ask` | Evidence-grounded explanation of a report |
| POST | `/api/v1/agent/ask` | Investigate a token and ask about its findings |
| GET | `/api/v1/dashboard` | Stored reports, alerts and recent investigations |
| GET | `/api/v1/developer` | Developer API overview and key management |
| GET/PUT | `/api/v1/profile` | Workspace profile |

Production requires authentication on every route except `/api/health`.
Browser requests use a Supabase Auth session; external clients use scoped
`Authorization: Bearer <key>` credentials. Local development is open by default.

## Project structure

```text
src/
  components/     Landing, dashboard, investigation, report, developer UI
  context/        Watchlist, history, currency, profile (localStorage + API sync)
  data/           Labelled landing-preview dataset only
  lib/            Formatting, verdict tones, page titles
  pages/          Route-level pages
  services/       Typed seam to the Express API
server/
  app.js          Express application factory
  index.js        Local server entry + graceful shutdown
  config/         Environment and token registry
  controllers/    Request handlers
  middleware/     CORS, request context, rate limits, API keys, validation, errors
  routes/         Versioned API route tree
  schemas/        Zod request schemas
  services/       Solana, CoinGecko/GeckoTerminal, reports, Supabase, cache
    verification/ Identity, price, liquidity, activity and completeness engine
  agent.service.js    Evidence-grounded LLM/deterministic explainer (server-side LLM key)
  monitoring.service.js Scheduled watchlist checks, snapshot diffs and change alerts
  supabase/       schema.sql to apply in a Supabase project
docs/
  ARCHITECTURE.md Data flow, contracts and operating notes
  VERIFICATION.md Classifications, thresholds, formulas and limitations
  DEMO.md         Hackathon presentation script (live-data walkthrough)
```

## Data and honesty rules

- Live flows never fall back to sample values. Missing upstream fields are returned
  as `null` and classified as not enough data/not checked, not estimated and not
  treated as token failures.
- Pool prices returned by one provider are described as same-snapshot observations,
  not independent verification of that provider. Unusual activity is never labelled
  manipulation or fraud without separate evidence.
- The landing-page preview is the only sample dataset and is labelled in the UI.
- Upstream failures, rate limits and unsupported tokens surface as explicit errors or
  partial reports with `provider.partial` / `provider.stale` flags.
- Credentials stay on the server. The browser only receives structured JSON.
- Reports describe market-data reliability. They are not financial advice and do not
  predict prices.

## Supabase

Apply `server/supabase/schema.sql` to a Supabase project, then set `SUPABASE_URL` and
`SUPABASE_SERVICE_ROLE_KEY` in `server/.env`. Tables cover profiles, investigations,
verification findings, watchlists, monitoring preferences, monitoring runs/alerts and
developer API keys. Row-level security is enabled; the service role bypasses it
server-side. Full instructions: [DEPLOYMENT.md](DEPLOYMENT.md).
