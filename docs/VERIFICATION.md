# MarketProof Verification Engine

The verification engine (`server/services/verification/`) turns already-normalised
Solana RPC and CoinGecko/GeckoTerminal responses into traceable findings. It does not
fetch data itself, so the same pure modules can be reused by the React report, the
developer API and tests.

```text
investigation.service.js
  ├─ Solana JSON-RPC mint account        -> blockchain facts
  ├─ CoinGecko/GeckoTerminal token/market -> price, liquidity, activity observations
  ├─ CoinGecko/GeckoTerminal token info   -> external metadata/flags
  └─ CoinGecko/GeckoTerminal pool OHLCV   -> candle baselines
        ↓
verification/engine.js runVerification()
  ├─ identity.js
  ├─ price.js
  ├─ liquidity.js
  ├─ activity.js
  └─ data-quality/completeness rollup
        ↓
report.verification { modules, findings, completeness, thresholds, warnings }
report.checks/categories/sources     (compatibility views for existing UI)
```

Run the unit tests with:

```bash
pnpm test
```

## Classifications

Every finding has a `classification`, a human label, and a legacy
`status` (`pass`/`warn`/`fail`) kept for older UI/database consumers.

| Classification | Legacy | Meaning |
| --- | --- | --- |
| `verified` | `pass` | Check performed; returned evidence matched the stated expectation/band. |
| `attention_required` | `fail` | Check performed; returned evidence contradicts the expectation or needs review before relying on the data. |
| `warning` | `warn` | Check performed; evidence is concentrated, imbalanced, stale past the fresh band, or a robust outlier. Descriptive only. |
| `not_enough_data` | `warn` | Returned data was insufficient to perform the check. |
| `not_checked` | `warn` | A required source/prerequisite was unavailable. |

Missing data is never converted into `attention_required`. Completeness reports count:

- `completed = verified + warning + attention_required`
- `failed = attention_required`
- `couldNotPerform = not_enough_data + not_checked`
- `coveragePct = completed / totalFindings × 100`

The legacy numeric `score` is a transparent compatibility finding balance over
evaluable findings only (`verified = 1`, `warning = 0.5`,
`attention_required = 0`). It is **not** a trust score and should not be used for
decisions without the classification counts and completeness.

## Evidence traceability

Each finding contains:

```json
{
  "id": "price.cross_pool_dispersion",
  "module": "price",
  "name": "Cross-pool price dispersion within one provider snapshot",
  "classification": "attention_required",
  "classificationLabel": "Attention required",
  "status": "fail",
  "source": "GeckoTerminal (CoinGecko Onchain)",
  "observed": "19.80% spread · median 1.01 · min 1 · max 1.2",
  "expected": "Spread within 1% (verified) or 3% (warning)",
  "observedAt": "2026-12-12T00:00:00.000Z",
  "collectedAt": "2026-12-12T00:00:00.000Z",
  "evidence": { "poolObservations": ["...actual returned prices..."] },
  "limitation": "Pools share one upstream snapshot; dispersion is not independent verification."
}
```

`completeness.sourcesUsed` records each source group (Solana RPC, market, token info,
OHLCV), whether it returned data, when it was collected/returned, its latest data
timestamp where available, and sanitized errors.

## 1. Token identity

Blockchain facts come from Solana JSON-RPC `getAccountInfo`/`getTokenSupply`:

- account exists and is a parsed SPL Token / Token-2022 mint;
- decimals, raw/UI supply, slot and fetched-at time;
- mint authority and freeze authority.

Checks performed:

- `identity.mint_exists` — authoritative account lookup.
- `identity.decimals_consistency` — external market/info decimals vs mint-account decimals.
- `identity.supply_consistency` — external supply vs mint-account UI supply, plus
  `getTokenSupply` raw-amount agreement where returned.
- `identity.mint_authority` / `identity.freeze_authority` — active authorities are
  `warning` facts for review, not proof of misuse.
- `identity.authority_metadata_consistency` — token-info authority fields vs mint account.
- `identity.external_name_symbol_consistency` — registry/market/info name-symbol records.
- `identity.external_risk_flags` — provider honeypot/verified flags, explicitly labelled
  as external claims, not blockchain facts.

Name and symbol are not stored in an SPL mint account. The report therefore never
presents branding metadata as verified by Solana RPC.

## 2. Price integrity

The price module builds observations from actual returned values only:

- aggregator token price;
- each returned pool's token price, using the correct base/quote side for the mint;
- latest primary-pool OHLCV close, timestamped at candle-bucket close.

Checks performed:

- `price.observations_available`
- `price.freshness` — age of the newest returned observation. Missing timestamps are
  `not_checked`.
- `price.cross_pool_dispersion` — `(max − min) / median × 100` across priced returned
  pools, with every pool price and median deviation recorded in evidence.
- `price.aggregator_pool_alignment` — aggregator price vs returned-pool median.
- `price.candle_alignment` — last candle close vs returned-pool median.
- `price.unusual_hourly_move` — latest hourly return vs preceding returns using a
  median/MAD robust z-score (see thresholds).

Pool prices in one CoinGecko/GeckoTerminal snapshot share an upstream provider. The
report therefore describes dispersion as internal consistency and does **not** claim
that multiple pools independently verify CoinGecko's underlying data.

## 3. Liquidity integrity

Liquidity is calculated only from returned pool reserves. There is no universal USD
threshold and no slippage estimate.

Checks performed:

- `liquidity.observations_available` — returned reserve total and count; provider total
  reserve and returned-pool coverage are reported separately.
- `liquidity.distribution` — largest returned pool share and HHI
  (`Σ share²`) over returned reserves.
- `liquidity.currentness` — newest returned pool last-trade timestamp.
- `liquidity.dex_concentration` — reserve share/HHI grouped by returned DEX.

Shares always use the sum of returned pools as the denominator. The returned set is a
provider market/top-pool set, not a census of all Solana venues. Execution slippage is
explicitly not estimated because executable quote/depth-curve data is not collected.

## 4. Trading activity

Checks performed:

- `activity.observations_available` — provider 24h volume and/or returned-pool volume
  and buy/sell counts.
- `activity.buy_sell_balance` — buy share over returned pools. Requires at least the
  configured minimum counted trades; otherwise `not_enough_data`.
- `activity.volume_concentration` — top returned-pool volume share/HHI.
- `activity.trader_breadth_reported` — breadth fields are reported as returned.
  Per-pool unique traders are **not** summed across pools (that would double-count);
  the maximum per-pool value is reported.
- `activity.unusual_volume_baseline` — latest completed candle volume vs preceding
  completed candle volumes using median/MAD robust scoring.
- `activity.holder_count_returned` — holder count is reported where returned; no
  universal holder-count pass/fail threshold is applied.

Unusual volume, unusual hourly returns and one-sided flow are descriptive findings
relative to returned baselines. They are not labelled manipulation or fraud.

## 5. Data completeness

Every investigation returns `verification.completeness` with:

- completed, failed (`attention_required`), verified, warning, not-enough-data and
  not-checked counts;
- `couldNotPerform` and `coveragePct`;
- deduplicated `missingFields`;
- `sourcesUsed` with availability, collection/return time, latest data time and errors;
- provider errors (sanitized source/code/message only).

The `dataQuality.source_availability` finding is `verified` only when all planned
source groups returned data, `warning` for a partial snapshot, and
`not_enough_data`/`not_checked` when too little returned to evaluate.

## Thresholds

Thresholds resolve from workspace monitoring preferences plus documented descriptive
bands (`verification.thresholds`, version `verification-thresholds-v1`):

| Area | Band | Default / derivation |
| --- | --- | --- |
| Freshness | verified ≤ fresh max; warning ≤ stale max; attention beyond | fresh = `stalePriceAlertMins` preference (default 15m); stale = `max(60m, fresh × 4)` |
| Pool dispersion / alignment | verified ≤ spread max; warning ≤ attention max; attention beyond | spread verified = `spreadAlertPct` preference (default 1%); attention = `max(3%, verified × 3)` |
| Supply consistency | verified ≤ 1%; warning ≤ 5%; attention beyond | documented identity cross-check bands |
| Liquidity/volume concentration | verified < 70% top returned pool; warning 70–<90%; attention ≥90% | descriptive concentration bands over returned pools only; HHI reported as a metric |
| Buy/sell imbalance | warning outside 15–85% buy share | requires ≥100 counted trades; descriptive flow only |
| Robust baselines | outlier when `|robust z| ≥ 5` | requires ≥12 candles; modified z uses `1.4826 × MAD`; zero-MAD deviations are reported with `z: null` |

These bands classify returned evidence for this workspace/snapshot. They are not
universal token-safety thresholds.

## Limitations surfaced in every report

- One snapshot, not continuous monitoring.
- Returned pools may not cover every venue.
- Same-provider pool dispersion does not independently verify the provider.
- No slippage estimate without executable depth/quote data.
- External flags/metadata are labelled as provider claims.
- Unusual activity is not manipulation/fraud evidence.
- MarketProof reports describe data reliability; they are not financial advice.
