# MarketProof Hackathon Demo Script

A 5–8 minute walkthrough using only live data. The landing-page preview is the
only sample dataset and is visibly labelled “Sample data”; everything in the
workspace is fetched live.

## Setup (before presenting)

```bash
pnpm install
pnpm dev:api   # terminal 1 — http://localhost:4000/api
pnpm dev       # terminal 2 — http://localhost:5173
pnpm smoke:deep  # optional pre-flight: real WIF investigation + agent + monitoring
```

Open http://localhost:5173. Suggested token: **WIF**
(`EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm`). Fallback: **JUP**.

## A. Open MarketProof

- Landing page: what MarketProof is (verification of market *data*, not price prediction).
- Point at the labelled sample report preview, then click **Open app**.
- Note the sidebar “Live onchain data” indicator.

## B–C. Enter a real mint and show retrieved token information

- Dashboard → token search, or **Investigate**.
- Enter the WIF mint address above (or just `WIF`) and run it.
- Show: resolved name/symbol, mint, decimals, live price/volume/liquidity.
- Say: “Decimals, supply and authorities come from Solana RPC; name/symbol and
  market figures come from CoinGecko/GeckoTerminal — the report keeps those apart.”

## D–E. Run checks and display the report

- Walk the Verification Engine panel: identity, price, liquidity, activity,
  data completeness — each with a classification
  (Verified / Attention required / Warning / Not enough data / Not checked).
- Open 2–3 findings in **Evidence findings**: observed evidence, expected band,
  source, timestamp. Emphasise:
  - pool prices are same-provider observations, not independent verification;
  - missing data (e.g. pool timestamps) is “not checked”, never a token failure;
  - no universal USD liquidity threshold is applied.
- Show the price chart + price observations card.

## F. Ask the AI agent

- In **Ask about this investigation**, ask: *“Why do pool prices differ?”*
  then *“What information is missing?”*
- Point out the section split — Facts / Observations / Possible explanations /
  Uncertainty / Suggested checks — and the cited finding chips under each answer.
- Honest line: “The agent explains the engine’s findings; it never fetches or
  invents market data. With an LLM key configured this runs through the model
  with citation and numeric grounding checks; without one it falls back to a
  deterministic summary of the same evidence.” (Check the mode badge shown.)

## G. Monitoring

- Add WIF to the watchlist (Watch button on the report or Watchlist quick-add).
- Watchlist → **Check now**: shows a real re-investigation, change alerts
  (usually none if nothing moved beyond thresholds — that is correct) and
  finding alerts (e.g. liquidity concentration) with evidence.
- Mention scheduled monitoring: Settings → polling interval + change thresholds;
  scheduler status is visible on the dashboard data-coverage card.
- Dashboard **Alerts** panel aggregates persisted alerts.

## H. Developer API

- Open **Developer API** (`/app/developer`):
  - `POST /v1/investigations` and `GET /v1/reports/:id` return the full
    structured report (`verification.findings`, `completeness`, `thresholds`).
  - `POST /v1/reports/:id/agent/ask` for explanations; `GET /v1/monitoring/alerts`
    for alerts; scoped keys + rate limits documented with cURL examples.
- Show the live example response (loaded from the running API for WIF).

## Error-path talking points (if asked)

- Invalid address → structured 400; non-mint/system account → 404.
- Provider rate limit (429) → partial report with `not_enough_data`/`not_checked`
  findings and stale/partial flags — never fabricated values.
- `pnpm test` (34 tests), `pnpm lint`, `pnpm build`, `pnpm smoke:deep` all pass;
  `pnpm audit` reports no known vulnerabilities.

## Close

“MarketProof doesn’t tell you what price will do. It tells you whether the
price you’re looking at is supported by coherent, fresh, traceable evidence —
and exactly what it couldn’t check.”
