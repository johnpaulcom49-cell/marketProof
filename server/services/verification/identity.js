import { asAuthority } from "../../utils/normalize.js";
import { CLASSIFICATION } from "./thresholds.js";
import { deviationPct, num } from "./stats.js";
import { makeFinding, summarizedModule } from "./finding.js";

const cleanText = (value) => {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  return text ? text : null;
};

const normalizeIdentityText = (value) => cleanText(value)?.toLowerCase().replace(/^\$/, "") || null;

const formatNumber = (value) =>
  num(value) === null ? "unknown" : num(value).toLocaleString("en-US", { maximumFractionDigits: 6 });

function supplyCandidates(marketToken, decimals) {
  const normalized = num(marketToken?.normalizedTotalSupply);
  const totalRaw = num(marketToken?.totalSupply);
  const factor = Number.isFinite(decimals) ? 10 ** decimals : null;
  return [
    normalized !== null
      ? {
          source: "market normalized total supply",
          value: normalized,
          reportedValue: normalized,
          unit: "ui_amount",
        }
      : null,
    totalRaw !== null && factor
      ? {
          source: "market total supply (raw units converted by mint decimals)",
          value: totalRaw / factor,
          reportedValue: totalRaw,
          unit: "raw_amount_converted_to_ui",
        }
      : null,
  ].filter(Boolean);
}

export function analyzeIdentity({
  identity,
  solana = null,
  marketToken = null,
  infoToken = null,
  marketProviderLabel = "Onchain market provider",
  infoProviderLabel = "Onchain token-info provider",
  errors = {},
  thresholds,
  collectedAt,
}) {
  const findings = [];
  const solanaTime = solana?.fetchedAt || collectedAt;
  const isMint = Boolean(solana?.exists && solana?.isMint);
  const rpcError = errors.solana?.message || "Solana RPC unavailable";

  if (!solana) {
    findings.push(
      makeFinding({
        id: "identity.mint_exists",
        module: "identity",
        name: "Mint account exists as an SPL mint",
        classification: CLASSIFICATION.NOT_CHECKED,
        summary: "The mint account could not be checked because Solana RPC did not return a result.",
        source: "Solana RPC getAccountInfo",
        observed: rpcError,
        expected: "Parsed SPL Token or Token-2022 mint account",
        observedAt: collectedAt,
        collectedAt,
        evidence: { blockchainFact: null },
        missingFields: ["solana_mint_account"],
        limitation: "A missing RPC response is not evidence that the mint does or does not exist.",
      }),
    );
  } else if (!solana.exists) {
    findings.push(
      makeFinding({
        id: "identity.mint_exists",
        module: "identity",
        name: "Mint account exists as an SPL mint",
        classification: CLASSIFICATION.ATTENTION_REQUIRED,
        summary: "Solana RPC returned no account at the submitted address.",
        source: "Solana RPC getAccountInfo",
        observed: "Account not found",
        expected: "Existing SPL Token or Token-2022 mint account",
        observedAt: solanaTime,
        collectedAt,
        evidence: { blockchainFact: { exists: false, mint: identity.mint, slot: solana.slot ?? null } },
        limitation: "This is a blockchain account lookup result for the exact submitted address.",
      }),
    );
  } else if (!isMint) {
    findings.push(
      makeFinding({
        id: "identity.mint_exists",
        module: "identity",
        name: "Mint account exists as an SPL mint",
        classification: CLASSIFICATION.ATTENTION_REQUIRED,
        summary: "The account exists but is not an SPL mint account.",
        source: "Solana RPC getAccountInfo",
        observed: `Account owner ${solana.ownerProgram || "unknown"}; parsed type is not mint`,
        expected: "SPL Token or Token-2022 mint account",
        observedAt: solanaTime,
        collectedAt,
        evidence: {
          blockchainFact: {
            exists: true,
            isMint: false,
            ownerProgram: solana.ownerProgram || null,
            mint: identity.mint,
            slot: solana.slot ?? null,
          },
        },
      }),
    );
  } else {
    findings.push(
      makeFinding({
        id: "identity.mint_exists",
        module: "identity",
        name: "Mint account exists as an SPL mint",
        classification: CLASSIFICATION.VERIFIED,
        summary: `${solana.tokenProgram || "SPL"} mint account verified from Solana RPC at slot ${solana.slot ?? "unknown"}.`,
        source: "Solana RPC getAccountInfo",
        observed: `${solana.tokenProgram || "SPL"} mint · ${solana.decimals ?? "unknown"} decimals`,
        expected: "Existing SPL Token or Token-2022 mint account",
        observedAt: solanaTime,
        collectedAt,
        evidence: {
          blockchainFact: {
            exists: true,
            isMint: true,
            tokenProgram: solana.tokenProgram || null,
            ownerProgram: solana.ownerProgram || null,
            decimals: solana.decimals ?? null,
            supplyUi: solana.supplyUi ?? null,
            supplyRaw: solana.supplyRaw ?? null,
            mintAuthority: solana.mintAuthority ?? null,
            freezeAuthority: solana.freezeAuthority ?? null,
            slot: solana.slot ?? null,
          },
        },
      }),
    );
  }

  const externalDecimals = [
    { source: marketProviderLabel, value: num(marketToken?.decimals) },
    { source: infoProviderLabel, value: num(infoToken?.decimals) },
  ].filter((entry) => entry.value !== null);

  if (!isMint) {
    findings.push(
      makeFinding({
        id: "identity.decimals_consistency",
        module: "identity",
        name: "External decimals match the mint account",
        classification: solana ? CLASSIFICATION.NOT_CHECKED : CLASSIFICATION.NOT_CHECKED,
        summary: "Decimals cannot be cross-checked until a mint account is verified.",
        source: "Solana RPC vs external token metadata",
        observed: solana ? "No verified on-chain mint decimals" : rpcError,
        expected: "External decimals equal mint-account decimals",
        observedAt: solanaTime,
        collectedAt,
        missingFields: ["solana_mint_decimals"],
      }),
    );
  } else if (!externalDecimals.length) {
    findings.push(
      makeFinding({
        id: "identity.decimals_consistency",
        module: "identity",
        name: "External decimals match the mint account",
        classification: CLASSIFICATION.NOT_ENOUGH_DATA,
        summary: "External providers did not return decimals, so only the blockchain value can be reported.",
        source: "External token metadata",
        observed: "No external decimals returned",
        expected: "External decimals equal mint-account decimals",
        observedAt: solanaTime,
        collectedAt,
        evidence: { blockchainFact: { decimals: solana.decimals ?? null } },
        missingFields: ["external_token_decimals"],
      }),
    );
  } else {
    const mismatches = externalDecimals.filter((entry) => entry.value !== solana.decimals);
    findings.push(
      makeFinding({
        id: "identity.decimals_consistency",
        module: "identity",
        name: "External decimals match the mint account",
        classification: mismatches.length ? CLASSIFICATION.ATTENTION_REQUIRED : CLASSIFICATION.VERIFIED,
        summary: mismatches.length
          ? "At least one external decimals value disagrees with the mint account."
          : "Decimals returned by external metadata match the mint account.",
        source: "Solana RPC vs external token metadata",
        observed: [
          `Solana RPC ${solana.decimals ?? "unknown"}`,
          ...externalDecimals.map((entry) => `${entry.source} ${entry.value}`),
        ].join(" · "),
        expected: "Identical decimals across sources",
        observedAt: solanaTime,
        collectedAt,
        evidence: {
          blockchainFact: { decimals: solana.decimals ?? null },
          externalMetadata: externalDecimals,
        },
      }),
    );
  }

  const candidates = supplyCandidates(marketToken, solana?.decimals);
  if (!isMint) {
    findings.push(
      makeFinding({
        id: "identity.supply_consistency",
        module: "identity",
        name: "External supply matches the mint account",
        classification: CLASSIFICATION.NOT_CHECKED,
        summary: "Supply cannot be cross-checked until a mint account is verified.",
        source: "Solana RPC vs external market metadata",
        observed: solana ? "No verified mint supply" : rpcError,
        expected: `Within ${thresholds.identity.supplyVerifiedMaxDifferencePct}%`,
        observedAt: solanaTime,
        collectedAt,
        missingFields: ["solana_mint_supply"],
      }),
    );
  } else if (!candidates.length) {
    findings.push(
      makeFinding({
        id: "identity.supply_consistency",
        module: "identity",
        name: "External supply matches the mint account",
        classification: CLASSIFICATION.NOT_ENOUGH_DATA,
        summary: "The market provider did not return total supply, so supply was not cross-checked.",
        source: marketProviderLabel,
        observed: "External supply unavailable",
        expected: `Within ${thresholds.identity.supplyVerifiedMaxDifferencePct}% of Solana RPC supply`,
        observedAt: solanaTime,
        collectedAt,
        evidence: { blockchainFact: { supplyUi: solana.supplyUi ?? null, supplyRaw: solana.supplyRaw ?? null } },
        missingFields: ["external_total_supply"],
      }),
    );
  } else {
    const comparisons = candidates.map((candidate) => ({
      ...candidate,
      differencePct: deviationPct(candidate.value, solana.supplyUi),
    }));
    const comparable = comparisons.filter((entry) => entry.differencePct !== null);
    const worst = comparable.reduce(
      (max, entry) => (max === null || entry.differencePct > max.differencePct ? entry : max),
      null,
    );
    const rawSupplyMatches =
      solana.verifiedSupply?.amount == null || solana.supplyRaw == null
        ? null
        : String(solana.verifiedSupply.amount) === String(solana.supplyRaw);
    const classification =
      worst?.differencePct == null
        ? CLASSIFICATION.NOT_ENOUGH_DATA
        : worst.differencePct <= thresholds.identity.supplyVerifiedMaxDifferencePct && rawSupplyMatches !== false
          ? CLASSIFICATION.VERIFIED
          : worst.differencePct <= thresholds.identity.supplyAttentionMaxDifferencePct
            ? CLASSIFICATION.WARNING
            : CLASSIFICATION.ATTENTION_REQUIRED;

    findings.push(
      makeFinding({
        id: "identity.supply_consistency",
        module: "identity",
        name: "External supply matches the mint account",
        classification,
        summary:
          classification === CLASSIFICATION.VERIFIED
            ? "Returned external supply is consistent with the mint-account supply."
            : "Returned external supply differs from the mint-account supply beyond the verified band.",
        source: "Solana RPC vs external market metadata",
        observed: comparisons
          .map(
            (entry) =>
              `${entry.source} ${formatNumber(entry.value)} (${entry.differencePct === null ? "difference unknown" : `${entry.differencePct.toFixed(2)}%`})`,
          )
          .join(" · "),
        expected: `Within ${thresholds.identity.supplyVerifiedMaxDifferencePct}% (verified) or ${thresholds.identity.supplyAttentionMaxDifferencePct}% (warning)`,
        observedAt: solanaTime,
        collectedAt,
        evidence: {
          blockchainFact: {
            supplyUi: solana.supplyUi ?? null,
            supplyRaw: solana.supplyRaw ?? null,
            getTokenSupplyRaw: solana.verifiedSupply?.amount ?? null,
            getTokenSupplyMatchesMintAccount: rawSupplyMatches,
          },
          externalMetadata: comparisons,
          worstDifferencePct: worst?.differencePct ?? null,
        },
        missingFields: worst ? [] : ["external_total_supply"],
        limitation:
          "Market providers sometimes report circulating rather than total supply; a difference is an inconsistency to review, not proof of incorrect on-chain supply.",
      }),
    );
  }

  const authorityFinding = (kind) => {
    const isMintAuthority = kind === "mint";
    const id = isMintAuthority ? "identity.mint_authority" : "identity.freeze_authority";
    const name = isMintAuthority ? "Mint authority status" : "Freeze authority status";
    const value = isMintAuthority ? solana?.mintAuthority : solana?.freezeAuthority;
    if (!isMint) {
      return makeFinding({
        id,
        module: "identity",
        name,
        classification: CLASSIFICATION.NOT_CHECKED,
        summary: `${name} was not checked because no verified mint account was returned.`,
        source: "Solana RPC getAccountInfo",
        observed: solana ? "No verified mint account" : rpcError,
        expected: authorityExpectation(isMintAuthority),
        observedAt: solanaTime,
        collectedAt,
        missingFields: [`solana_${kind}_authority`],
      });
    }
    const active = Boolean(asAuthority(value));
    return makeFinding({
      id,
      module: "identity",
      name,
      classification: active ? CLASSIFICATION.WARNING : CLASSIFICATION.VERIFIED,
      summary: active
        ? `${name} remains active at ${value}. This is a blockchain fact and a review point, not proof of misuse.`
        : `${name} is absent/renounced in the mint account.`,
      source: "Solana RPC getAccountInfo",
      observed: active ? String(value) : "Absent / renounced",
      expected: authorityExpectation(isMintAuthority),
      observedAt: solanaTime,
      collectedAt,
      evidence: { blockchainFact: { [isMintAuthority ? "mintAuthority" : "freezeAuthority"]: value ?? null } },
    });
  };

  findings.push(authorityFinding("mint"), authorityFinding("freeze"));

  if (!isMint) {
    findings.push(
      makeFinding({
        id: "identity.authority_metadata_consistency",
        module: "identity",
        name: "Authority metadata matches the mint account",
        classification: CLASSIFICATION.NOT_CHECKED,
        summary: "Authority metadata cannot be cross-checked without a verified mint account.",
        source: "Solana RPC vs token-info metadata",
        observed: solana ? "No verified mint authorities" : rpcError,
        expected: "External authority fields equal mint-account authorities",
        observedAt: solanaTime,
        collectedAt,
        missingFields: ["solana_mint_authorities"],
      }),
    );
  } else if (!infoToken) {
    findings.push(
      makeFinding({
        id: "identity.authority_metadata_consistency",
        module: "identity",
        name: "Authority metadata matches the mint account",
        classification: CLASSIFICATION.NOT_ENOUGH_DATA,
        summary: "Token-info metadata was unavailable, so authority fields could not be cross-checked.",
        source: infoProviderLabel,
        observed: "Token-info metadata unavailable",
        expected: "External authority fields equal mint-account authorities",
        observedAt: solanaTime,
        collectedAt,
        evidence: {
          blockchainFact: {
            mintAuthority: solana.mintAuthority ?? null,
            freezeAuthority: solana.freezeAuthority ?? null,
          },
        },
        missingFields: ["token_info_authorities"],
      }),
    );
  } else {
    const mismatches = [];
    const comparisons = [
      { field: "mintAuthority", onchain: solana.mintAuthority ?? null, external: asAuthority(infoToken.mintAuthority) },
      { field: "freezeAuthority", onchain: solana.freezeAuthority ?? null, external: asAuthority(infoToken.freezeAuthority) },
    ];
    for (const entry of comparisons) {
      if ((entry.onchain || null) !== (entry.external || null)) mismatches.push(entry.field);
    }
    findings.push(
      makeFinding({
        id: "identity.authority_metadata_consistency",
        module: "identity",
        name: "Authority metadata matches the mint account",
        classification: mismatches.length ? CLASSIFICATION.ATTENTION_REQUIRED : CLASSIFICATION.VERIFIED,
        summary: mismatches.length
          ? `Token-info authority metadata disagrees for ${mismatches.join(", ")}.`
          : "Authority fields returned by token-info metadata match the mint account.",
        source: "Solana RPC vs token-info metadata",
        observed: redactedObserved(comparisons),
        expected: "External authority fields equal mint-account authorities",
        observedAt: solanaTime,
        collectedAt,
        evidence: { blockchainFact: comparisons, externalMetadata: { source: infoProviderLabel } },
        limitation: "A null provider authority may mean absent or unreported; the blockchain mint account remains authoritative.",
      }),
    );
  }

  const identityRecords = [
    identity.canonical || identity.symbol || identity.name
      ? { source: "Canonical server registry", symbol: cleanText(identity.symbol), name: cleanText(identity.name) }
      : null,
    marketToken
      ? { source: marketProviderLabel, symbol: cleanText(marketToken.symbol), name: cleanText(marketToken.name) }
      : null,
    infoToken
      ? { source: infoProviderLabel, symbol: cleanText(infoToken.symbol), name: cleanText(infoToken.name) }
      : null,
  ].filter(Boolean);
  const symbolValues = identityRecords.map((r) => normalizeIdentityText(r.symbol)).filter(Boolean);
  const nameValues = identityRecords.map((r) => normalizeIdentityText(r.name)).filter(Boolean);
  const symbolMismatch = new Set(symbolValues).size > 1;
  const nameMismatch = new Set(nameValues).size > 1;
  const comparableRecords = identityRecords.filter((record) => record.symbol || record.name).length;

  findings.push(
    makeFinding({
      id: "identity.external_name_symbol_consistency",
      module: "identity",
      name: "Name and symbol are consistent across identity records",
      classification:
        comparableRecords < 2
          ? CLASSIFICATION.NOT_ENOUGH_DATA
          : symbolMismatch || nameMismatch
            ? CLASSIFICATION.ATTENTION_REQUIRED
            : CLASSIFICATION.VERIFIED,
      summary:
        comparableRecords < 2
          ? "Fewer than two identity records returned a name or symbol, so branding could not be cross-checked."
          : symbolMismatch || nameMismatch
            ? "Returned name/symbol values disagree across identity records."
            : "Returned name and symbol values are consistent across the available identity records.",
      source: identityRecords.map((record) => record.source).join(" · ") || "External identity metadata",
      observed: identityRecords
        .map((record) => `${record.source}: ${record.symbol || "unknown symbol"} / ${record.name || "unknown name"}`)
        .join(" · "),
      expected: "Same normalized name and symbol where returned",
      observedAt: collectedAt,
      collectedAt,
      evidence: { externalMetadata: identityRecords },
      missingFields: comparableRecords < 2 ? ["external_token_name_or_symbol"] : [],
      limitation: "Name and symbol are metadata, not fields stored in an SPL mint account. Solana RPC verifies the account, not branding.",
    }),
  );

  const riskFlagsPresent = typeof infoToken?.isHoneypot === "boolean" || typeof infoToken?.verified === "boolean";
  let riskClassification = CLASSIFICATION.NOT_ENOUGH_DATA;
  let riskSummary = "The token-info provider did not return honeypot or record-verification flags.";
  if (infoToken?.isHoneypot === true) {
    riskClassification = CLASSIFICATION.ATTENTION_REQUIRED;
    riskSummary = "The token-info provider flags this token as a honeypot/trading restriction risk. Treat this as an external-provider claim requiring review.";
  } else if (infoToken?.verified === false) {
    riskClassification = CLASSIFICATION.WARNING;
    riskSummary = "The token-info record is not marked verified by the provider. This is a metadata state, not a blockchain fact.";
  } else if (riskFlagsPresent) {
    riskClassification = CLASSIFICATION.VERIFIED;
    riskSummary = "Returned provider flags do not report a honeypot restriction or unverified-record warning.";
  }
  findings.push(
    makeFinding({
      id: "identity.external_risk_flags",
      module: "identity",
      name: "External token-risk flags",
      classification: riskClassification,
      summary: riskSummary,
      source: infoProviderLabel,
      observed: infoToken
        ? `honeypot=${infoToken.isHoneypot ?? "not returned"} · gt_verified=${infoToken.verified ?? "not returned"}`
        : "Token-info metadata unavailable",
      expected: "No honeypot flag; verified record where the provider offers verification",
      observedAt: collectedAt,
      collectedAt,
      evidence: {
        externalMetadata: {
          isHoneypot: infoToken?.isHoneypot ?? null,
          verified: infoToken?.verified ?? null,
          gtScore: infoToken?.gtScore ?? null,
        },
      },
      missingFields: riskFlagsPresent ? [] : ["token_info_risk_flags"],
      limitation: "Provider flags are external claims; MarketProof does not present them as independently proven blockchain facts.",
    }),
  );

  return summarizedModule({
    key: "identity",
    label: "Token identity",
    findings,
    summary: !solana
      ? "Solana identity could not be checked from the returned data."
      : !isMint
        ? "The submitted address did not verify as an SPL mint in the returned Solana account."
        : "Mint account facts were read from Solana RPC and separated from external metadata.",
    limitations: [
      "Name, symbol, image and socials are metadata, not fields stored in an SPL mint account; Solana RPC verifies account type, decimals, supply and authorities.",
      "A missing RPC or metadata response is reported as not checked/not enough data, not as a token defect.",
    ],
    metrics: {
      blockchainFacts: solana
        ? {
            exists: solana.exists ?? null,
            isMint: solana.isMint ?? null,
            tokenProgram: solana.tokenProgram || null,
            ownerProgram: solana.ownerProgram || null,
            decimals: solana.decimals ?? null,
            supplyUi: solana.supplyUi ?? null,
            supplyRaw: solana.supplyRaw ?? null,
            mintAuthority: solana.mintAuthority ?? null,
            freezeAuthority: solana.freezeAuthority ?? null,
            slot: solana.slot ?? null,
            fetchedAt: solana.fetchedAt || null,
          }
        : null,
      externalMetadata: {
        registry: identity.canonical
          ? { symbol: identity.symbol || null, name: identity.name || null, mint: identity.mint }
          : null,
        market: marketToken
          ? {
              symbol: marketToken.symbol || null,
              name: marketToken.name || null,
              decimals: marketToken.decimals ?? null,
              normalizedTotalSupply: marketToken.normalizedTotalSupply ?? null,
              totalSupply: marketToken.totalSupply ?? null,
            }
          : null,
        info: infoToken
          ? {
              symbol: infoToken.symbol || null,
              name: infoToken.name || null,
              decimals: infoToken.decimals ?? null,
              holdersCount: infoToken.holdersCount ?? null,
              isHoneypot: infoToken.isHoneypot ?? null,
              verified: infoToken.verified ?? null,
            }
          : null,
      },
      inconsistencies: findings
        .filter((finding) => finding.classification === CLASSIFICATION.ATTENTION_REQUIRED)
        .map((finding) => finding.id),
    },
  });
}

function authorityExpectation(isMintAuthority) {
  return isMintAuthority ? "Absent/renounced preferred; active authority is flagged for review" : "Absent/renounced preferred; active authority is flagged for review";
}

function redactedObserved(comparisons) {
  return comparisons
    .map((entry) => `${entry.field}: on-chain ${entry.onchain || "absent"} vs provider ${entry.external || "absent"}`)
    .join(" · ");
}
