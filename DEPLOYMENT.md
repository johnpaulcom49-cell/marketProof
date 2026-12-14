# MarketProof Deployment

MarketProof deploys as two pieces:

1. **Frontend** — static Vite build in `dist/` (any static host with SPA fallback).
2. **API** — Node/Express server in `server/` (container or any Node 20+ host).

```text
Browser ──> static frontend ──> VITE_API_URL ──> Express API (/api)
                                                      ├─ Solana JSON-RPC
                                                      ├─ CoinGecko/GeckoTerminal onchain
                                                      ├─ LLM (optional, server-side only)
                                                      └─ Supabase (optional persistence)
```

## Local development

```bash
pnpm install
cp server/.env.example server/.env   # optional; sensible defaults apply
pnpm dev:api                          # API  http://localhost:4000/api
pnpm dev                              # web  http://localhost:5173
```

Quick checks:

```bash
pnpm test        # unit + offline HTTP integration tests (no network)
pnpm lint
pnpm build       # production frontend build -> dist/
pnpm smoke       # live API checks (no upstream market calls)
pnpm smoke:deep  # + real WIF investigation, agent ask, monitoring check
```

When checking a production API, set `API_BASE` and `MARKETPROOF_API_KEY` to a
scoped developer key with the required endpoint scopes.

## Environment variables

Server (`server/.env` — copy from `server/.env.example`; never commit filled values):

| Variable | Required | Notes |
| --- | --- | --- |
| `PORT` | No (4000) | API listen port. |
| `CORS_ORIGIN` | **Yes in prod** | Comma-separated allowed frontend origins, e.g. `https://app.example.com`. |
| `TRUST_PROXY` | Behind proxy | `1` when terminated by a load balancer/reverse proxy. |
| `SOLANA_RPC_URL` | No | Public mainnet-beta works for dev; use a dedicated RPC in production. |
| `COINGECKO_API_KEY` + `COINGECKO_API_TIER` | No | Without a key the API uses the keyless GeckoTerminal fallback and labels it. Tier must match the key (`demo`/`pro`). |
| `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` | **Required in prod** | Backend-only Supabase credentials authenticate browser sessions and persist workspace data. Without them, local development uses bounded memory; configured outages return explicit HTTP 503 errors. |
| `REQUIRE_API_KEY`, `MARKETPROOF_API_KEY` | Optional | Authentication defaults on when `NODE_ENV=production`. The browser uses Supabase Auth sessions; external clients use scoped bearer keys. `MARKETPROOF_API_KEY` is an optional environment key. Set `REQUIRE_API_KEY=0` only for isolated local development. |
| `MARKETPROOF_ADMIN_KEY` | For key management | Fail-closed: developer key endpoints return 503 until set. |
| `LLM_API_KEY`, `LLM_MODEL`, `LLM_BASE_URL` | No | Without them the agent returns a labelled deterministic evidence summary. |
| `MONITORING_ENABLED`, `MONITORING_INTERVAL_MINUTES`, `MONITORING_MAX_TOKENS`, `MONITORING_MAX_WORKSPACES_PER_TICK` | No | Scheduler defaults; workspace preferences can override the interval. Workspaces are processed in round-robin batches. |
| `RATE_LIMIT_*` | No | Per-window limits (general/investigation/quotes/agent). |

Frontend (build-time, `VITE_*` values are public by design — never put secrets here):

| Variable | Default | Notes |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:4000/api` | Public API base URL baked into the static build. Set it before `pnpm build` for deployed environments. |
| `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` | Required in production | Public Supabase Auth configuration. The anon key is designed for browser use; never use the service-role key here. |

## Supabase setup

1. Create a Supabase project.
2. Run `server/supabase/schema.sql` in the SQL editor (idempotent; includes
   `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` for monitoring preferences).
3. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `server/.env`.
   The service-role key is used **server-side only**; RLS is enabled on all tables
   so anon/authenticated clients cannot read them directly.
4. In **Authentication → Providers**, enable Email sign-in. In **Authentication
   → URL Configuration**, set the deployed frontend as the Site URL and add its
   origin to the redirect allow list. Add `http://localhost:5173` for local
   development when needed. Use a production-ready SMTP provider if account
   confirmation emails must be delivered reliably.
5. Set the same project's `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in
   the frontend build environment, then rebuild. These are public client
   settings; never use the service-role key in the frontend.

Without Supabase the API still runs against the in-memory store; `/api/health`
and `/api/v1/meta` report the active persistence mode. If Supabase is configured
but unavailable, affected operations return a structured 503 and the status
endpoints label persistence as unavailable; they do not claim a memory fallback
was stored durably.

## Docker (API)

```bash
cp server/.env.example server/.env   # fill production values
docker compose up -d --build         # API on http://localhost:4000/api
docker compose logs -f api
curl http://localhost:4000/api/health
```

Without Compose: `docker build -t marketproof-api .` then
`docker run --env-file server/.env -p 4000:4000 marketproof-api`.

Health endpoint: `GET /api/health` (public, used by the Docker healthcheck).

## Frontend (static)

```bash
VITE_API_URL=https://api.example.com/api pnpm build
# serve dist/ with SPA fallback to index.html, e.g. nginx:
#   location / { try_files $uri $uri/ /index.html; }
# or any static host's SPA setting (Vercel/Netlify/Cloudflare Pages: set the
# same fallback; build command `pnpm build`, output `dist`).
pnpm preview   # local preview of the production build
```

## Production checklist

- [ ] `CORS_ORIGIN` restricted to the real frontend origin(s).
- [ ] `NODE_ENV=production`, Supabase backend credentials, and frontend Supabase URL/anon key;
      API authentication defaults on (except `/api/health`). Issue scoped
      developer keys (`reports:read`, `tokens:read`, `monitoring:read/write`, `agent:ask`)
      instead of sharing the environment key.
- [ ] Never put an API key or service-role key in `VITE_*` variables or browser code.
- [ ] `MARKETPROOF_ADMIN_KEY` set (developer key management fails closed without it).
- [ ] Secrets only in server environment — never in `VITE_*` vars or the repo.
- [ ] Supabase project created, schema applied, RLS enabled (default in schema).
- [ ] Dedicated Solana RPC URL if traffic exceeds public rate limits.
- [ ] `pnpm smoke:deep` passes against the deployed API.
- [ ] Monitoring: watchlist tokens added in the UI; scheduler interval reviewed
      against provider rate limits (default 15m, max 5 tokens/run).

## Honest limitations

- Without `COINGECKO_API_KEY`, market data comes from the keyless GeckoTerminal
  fallback and responses label that source; public rate limits apply.
- Without `LLM_API_KEY`, agent answers are deterministic evidence summaries.
- Without Supabase credentials, investigations/watchlists/alerts live in process
  memory and reset on restart.
- The frontend requires Supabase Auth in production. Local development without
  frontend Supabase variables keeps the unauthenticated local workspace behavior.
- Email delivery is not implemented; alerts are in-app (dashboard/watchlist/API).
