import { env } from "../config/env.js";
import { fetchJson } from "../utils/fetchJson.js";
import { logger, safeError } from "../utils/logger.js";

/**
 * Evidence-grounded investigation agent.
 *
 * The agent explains the verification engine's structured findings. It never
 * fetches market data itself and never replaces verification. With an LLM key
 * configured it calls an OpenAI-compatible Chat Completions API server-side
 * with a compact evidence packet, validates citations and numeric claims
 * against that packet, and falls back to a deterministic evidence summary if
 * the model is unavailable or its output fails grounding checks.
 */

const truncate = (value, max = 600) => {
  const text = value === null || value === undefined ? "" : String(value);
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
};

const compactFinding = (finding) => ({
  id: finding.id,
  module: finding.module,
  name: finding.name,
  classification: finding.classification,
  classificationLabel: finding.classificationLabel,
  summary: truncate(finding.summary, 500),
  source: finding.source,
  observed: truncate(finding.observed, 700),
  expected: truncate(finding.expected, 300),
  observedAt: finding.observedAt || null,
  limitation: finding.limitation ? truncate(finding.limitation, 400) : null,
});

export function buildEvidencePacket(report) {
  const verification = report?.verification || null;
  const findings = verification
    ? verification.findings
    : (report?.checks || []).map((check) => ({
        id: check.name,
        module: check.module || "legacy",
        name: check.name,
        classification: check.classification || (check.status === "fail" ? "attention_required" : check.status === "pass" ? "verified" : "warning"),
        classificationLabel: check.classificationLabel || check.status,
        summary: check.summary || check.observed,
        source: check.source,
        observed: check.observed,
        expected: check.expected,
        observedAt: check.observedAt || null,
        limitation: check.limitation || null,
      }));

  const modules = verification?.modules
    ? Object.values(verification.modules).map((module) => ({
        key: module.key,
        label: module.label,
        status: module.status,
        summary: truncate(module.summary, 500),
        counts: module.counts,
        missingFields: module.missingFields || [],
        metrics: compactMetrics(module.key, module.metrics),
      }))
    : [];

  const completeness = report?.completeness || verification?.completeness || null;

  return {
    token: {
      id: report?.id || null,
      symbol: report?.symbol || null,
      name: report?.name || null,
      mint: report?.mint || null,
      decimals: report?.decimals ?? null,
      priceUSD: report?.priceUSD ?? null,
      change24h: report?.change24h ?? null,
      volume24hUSD: report?.volume24hUSD ?? null,
      liquidityUSD: report?.liquidityUSD ?? null,
      marketCapUSD: report?.marketCapUSD ?? null,
      holders: report?.holders ?? null,
      generatedAt: report?.generatedAt || null,
      updatedMinsAgo: report?.updatedMinsAgo ?? null,
    },
    overall: {
      status: report?.verificationStatus || verification?.overallStatus || null,
      label: report?.verificationStatusLabel || verification?.overallStatusLabel || report?.verdict || null,
      confidence: report?.confidence || null,
      summary: truncate(report?.summary, 800),
    },
    modules,
    findings: findings.map(compactFinding),
    completeness: completeness
      ? {
          totalFindings: completeness.totalFindings,
          completed: completeness.completed,
          failed: completeness.failed,
          verified: completeness.verified,
          warnings: completeness.warnings,
          attentionRequired: completeness.attentionRequired,
          notEnoughData: completeness.notEnoughData,
          notChecked: completeness.notChecked,
          couldNotPerform: completeness.couldNotPerform,
          coveragePct: completeness.coveragePct,
          missingFields: completeness.missingFields || [],
          sourcesUsed: (completeness.sourcesUsed || []).map((source) => ({
            name: source.name,
            kind: source.kind,
            status: source.status,
            collectedAt: source.collectedAt || null,
            latestDataAt: source.latestDataAt || null,
          })),
          providerErrors: completeness.providerErrors || [],
        }
      : null,
    thresholds: verification?.thresholds || report?.thresholds || null,
    provider: {
      onchain: report?.provider?.onchain || null,
      market: report?.provider?.market || null,
      info: report?.provider?.info || null,
      ohlcv: report?.provider?.ohlcv || null,
      stale: Boolean(report?.provider?.stale),
      partial: Boolean(report?.provider?.partial),
      keyless: report?.provider?.keyless ?? null,
    },
    limitations: verification?.limitations || [],
  };
}

function compactMetrics(moduleKey, metrics = {}) {
  if (!metrics) return {};
  if (moduleKey === "identity") {
    return {
      blockchainFacts: metrics.blockchainFacts || null,
      inconsistencies: metrics.inconsistencies || [],
    };
  }
  if (moduleKey === "price") {
    return {
      observationCount: metrics.observationCount,
      poolObservationCount: metrics.poolObservationCount,
      referenceMedianUSD: metrics.referenceMedianUSD,
      poolSpread: metrics.poolSpread,
      marketVsPoolMedianDeviationPct: metrics.marketVsPoolMedianDeviationPct,
      newestObservation: metrics.newestObservation,
      latestHourlyReturnPct: metrics.latestHourlyReturnPct,
      candleCount: metrics.candleCount,
    };
  }
  if (moduleKey === "liquidity") {
    return {
      returnedPoolCount: metrics.returnedPoolCount,
      poolsWithReserveCount: metrics.poolsWithReserveCount,
      totalReturnedReserveUsd: metrics.totalReturnedReserveUsd,
      providerTotalReserveUsd: metrics.providerTotalReserveUsd,
      topPool: metrics.topPool,
      hhi: metrics.concentration?.hhi ?? null,
      effectivePoolCount: metrics.concentration?.effectiveCount ?? null,
    };
  }
  if (moduleKey === "activity") {
    return {
      providerVolume24hUsd: metrics.providerVolume24hUsd,
      returnedPoolVolume24hUsd: metrics.returnedPoolVolume24hUsd,
      buySharePct: metrics.buySharePct,
      transactions: metrics.transactions,
      holders: metrics.holders,
      candleBaseline: metrics.candleBaseline,
    };
  }
  return {};
}

function selectRelevantFindings(packet, question) {
  const text = String(question || "").toLowerCase();
  const byModule = (module) => packet.findings.filter((finding) => finding.module === module);
  const flagged = packet.findings.filter((finding) =>
    ["attention_required", "warning"].includes(finding.classification),
  );
  const incomplete = packet.findings.filter((finding) =>
    ["not_enough_data", "not_checked"].includes(finding.classification),
  );

  const wants = {
    price: /price|spread|differ|disagree|pool price|fresh|stale/.test(text),
    liquidity: /liquidit|depth|reserve|pool/.test(text),
    activity: /activity|trading|volume|buy|sell|unusual|trade/.test(text),
    identity: /identity|mint|authority|supply|symbol|name|honeypot|holder/.test(text),
    missing: /missing|unknown|not enough|not checked|complete|coverage|data/.test(text),
    why: /why|flag|attention|warning|concern|issue|problem/.test(text),
  };

  let selected = [];
  if (wants.price) selected.push(...byModule("price"));
  if (wants.liquidity) selected.push(...byModule("liquidity"), ...byModule("price"));
  if (wants.activity) selected.push(...byModule("activity"));
  if (wants.identity) selected.push(...byModule("identity"));
  if (wants.missing) selected.push(...incomplete);
  if (wants.why || !selected.length) selected.push(...flagged);
  if (!selected.length || (!wants.price && !wants.liquidity && !wants.activity && !wants.identity && !wants.missing)) {
    selected.push(...packet.findings.filter((finding) => finding.id === "identity.mint_exists"));
  }

  const seen = new Set();
  return selected.filter((finding) => {
    if (seen.has(finding.id)) return false;
    seen.add(finding.id);
    return true;
  }).slice(0, 10);
}

function possibleExplanationsFor(selected, packet) {
  const explanations = [];
  const modules = new Set(selected.map((finding) => finding.module));
  if (modules.has("price")) {
    explanations.push(
      "Possible explanations for price differences (not measured in this evidence): pool-specific depth, fees, timing between trades, or price impact from trade size can make returned pool prices differ.",
    );
  }
  if (modules.has("liquidity")) {
    explanations.push(
      "Possible explanation for liquidity concentration: the returned set is the provider's top/market pools for this snapshot, so distribution describes those returned pools rather than every Solana venue.",
    );
  }
  if (modules.has("activity")) {
    explanations.push(
      "Possible explanations for unusual or one-sided activity include genuine volatility-driven trading or concentrated trading. This evidence does not establish a cause or intent.",
    );
  }
  if (modules.has("identity")) {
    explanations.push(
      "Possible explanations for metadata mismatches include stale provider metadata or a provider reporting a different supply definition; the Solana mint account remains authoritative for decimals, supply and authorities.",
    );
  }
  if (!packet.token.priceUSD && modules.has("price")) {
    explanations.push("No price explanation can be formed because no priced observation was returned.");
  }
  return explanations;
}

function suggestedChecksFor(selected, packet) {
  const suggestions = [];
  const modules = new Set(selected.map((finding) => finding.module));
  const suggested = (text) => {
    if (!suggestions.includes(text)) suggestions.push(text);
  };
  if (modules.has("price")) {
    suggested("Re-run the investigation and compare the newest returned pool prices and timestamps before relying on a displayed price.");
    suggested("If considering a trade, compare an executable quote for the intended size; MarketProof does not estimate slippage from these findings.");
  }
  if (modules.has("liquidity")) {
    suggested("Inspect the token pool list endpoint for returned pools, reserves and DEX distribution, and keep the token on monitoring if concentration matters to you.");
  }
  if (modules.has("activity")) {
    suggested("Compare the next monitoring snapshot's volume and buy/sell balance with this baseline instead of judging unusual activity from one snapshot alone.");
  }
  if (modules.has("identity")) {
    suggested("Verify the exact mint address against the project's official listing, then review active mint/freeze authority fields if flagged.");
  }
  if (packet.completeness?.couldNotPerform > 0) {
    suggested("Re-run the investigation when missing source fields are available; missing checks should be treated as unknown, not as failures.");
  }
  if (!suggestions.length) {
    suggested("Re-run the investigation before acting if market conditions may have moved since this snapshot.");
  }
  return suggestions.slice(0, 5);
}

function composeAnswer({ facts, observations, possibleExplanations, uncertainty, suggestedChecks }) {
  const section = (title, lines) =>
    lines?.length ? `${title}\n${lines.map((line) => `- ${line}`).join("\n")}` : null;
  return [
    section("Facts", facts),
    section("Observations", observations),
    section("Possible explanations", possibleExplanations),
    section("Uncertainty and missing information", uncertainty),
    section("Suggested additional checks", suggestedChecks),
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function buildFallbackAnswer(report, { question = "", fallbackReason = "llm_not_configured" } = {}) {
  const packet = buildEvidencePacket(report);
  const selected = selectRelevantFindings(packet, question);
  const identityModule = packet.modules.find((module) => module.key === "identity");
  const facts = [];
  const factsMetrics = identityModule?.metrics?.blockchainFacts;
  if (factsMetrics) {
    facts.push(
      `Solana RPC returned a mint account: ${factsMetrics.tokenProgram || "SPL"} mint, ${factsMetrics.decimals ?? "unknown"} decimals, UI supply ${factsMetrics.supplyUi ?? "unknown"}, mint authority ${factsMetrics.mintAuthority || "absent/renounced"}, freeze authority ${factsMetrics.freezeAuthority || "absent/renounced"}.`,
    );
  } else {
    const mintFinding = packet.findings.find((finding) => finding.id === "identity.mint_exists");
    if (mintFinding) facts.push(`Identity check: ${mintFinding.summary}`);
  }
  facts.push(
    `Snapshot generated at ${packet.token.generatedAt || "unknown"} from ${packet.provider.onchain || "the configured onchain provider"}.`,
  );
  if (!factsMetrics && packet.token.mint) {
    facts.push(`Submitted mint: ${packet.token.mint}.`);
  }

  const observations = selected.map(
    (finding) => `${finding.classificationLabel}: ${finding.summary} Observed: ${finding.observed}`,
  );
  const possibleExplanations = possibleExplanationsFor(selected, packet);
  const uncertainty = [];
  if (packet.completeness) {
    uncertainty.push(
      `${packet.completeness.couldNotPerform} of ${packet.completeness.totalFindings} checks could not be performed from returned data (${packet.completeness.notEnoughData} not enough data, ${packet.completeness.notChecked} not checked).`,
    );
    if (packet.completeness.missingFields?.length) {
      uncertainty.push(`Missing information: ${packet.completeness.missingFields.join(", ")}.`);
    }
  }
  for (const limitation of packet.limitations.slice(0, 3)) uncertainty.push(limitation);
  if (packet.provider.partial) uncertainty.push("This snapshot is partial because at least one planned source group was unavailable.");

  const suggestedChecks = suggestedChecksFor(selected, packet);
  const citedFindingIds = [...new Set(selected.map((finding) => finding.id))];
  const answer = composeAnswer({ facts, observations, possibleExplanations, uncertainty, suggestedChecks });

  return {
    answer,
    facts,
    observations,
    possibleExplanations,
    uncertainty,
    missingInformation: packet.completeness?.missingFields || [],
    suggestedChecks,
    citedFindingIds,
    evidenceUsed: selected,
    mode: "deterministic-evidence-summary",
    provider: "marketproof-verification-engine",
    model: null,
    fallbackReason,
    report: reportSummaryForAgent(report, packet),
    generatedAt: new Date().toISOString(),
  };
}

function reportSummaryForAgent(report, packet) {
  return {
    id: report?.id || null,
    symbol: report?.symbol || null,
    name: report?.name || null,
    mint: report?.mint || null,
    generatedAt: report?.generatedAt || null,
    verificationStatus: packet.overall.status,
    verificationStatusLabel: packet.overall.label,
    confidence: packet.overall.confidence,
  };
}

const NUMBER_RE = /-?\d[\d,]*(?:\.\d+)?/g;

function numbersInText(text) {
  return [...String(text || "").matchAll(NUMBER_RE)].map((match) => Number(match[0].replace(/,/g, ""))).filter(Number.isFinite);
}

function numbersAllowedByPacket(packet) {
  const allowed = [];
  const walk = (value) => {
    if (typeof value === "number" && Number.isFinite(value)) allowed.push(value);
    else if (typeof value === "string") allowed.push(...numbersInText(value));
    else if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object") Object.values(value).forEach(walk);
  };
  walk(packet);
  return allowed;
}

function isNumberGrounded(candidate, allowed) {
  if (!Number.isFinite(candidate)) return false;
  return allowed.some((value) => {
    const tolerance = Math.max(0.02, Math.abs(value) * 0.005);
    return Math.abs(candidate - value) <= tolerance;
  });
}

function sanitizeStringArray(values, { maxItems = 8, maxLength = 800 } = {}) {
  if (!Array.isArray(values)) return [];
  return values
    .filter((value) => typeof value === "string")
    .map((value) => truncate(value.trim(), maxLength))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function parseModelAnswer(content, packet) {
  if (!content) return null;
  const text = typeof content === "string" ? content : JSON.stringify(content);
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  let parsed;
  try {
    parsed = JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }

  const knownIds = new Set(packet.findings.map((finding) => finding.id));
  const citedFindingIds = [...new Set(sanitizeStringArray(parsed.citedFindingIds, { maxItems: 20 }))].filter((id) =>
    knownIds.has(id),
  );
  const result = {
    facts: sanitizeStringArray(parsed.facts),
    observations: sanitizeStringArray(parsed.observations),
    possibleExplanations: sanitizeStringArray(parsed.possibleExplanations),
    uncertainty: sanitizeStringArray(parsed.uncertainty),
    suggestedChecks: sanitizeStringArray(parsed.suggestedChecks),
    citedFindingIds,
  };
  result.answer =
    typeof parsed.answer === "string" && parsed.answer.trim()
      ? truncate(parsed.answer.trim(), 6000)
      : composeAnswer(result);
  if (!result.answer || (!result.facts.length && !result.observations.length)) return null;

  const allowed = numbersAllowedByPacket(packet);
  const candidateNumbers = numbersInText(
    [result.answer, ...result.facts, ...result.observations, ...result.possibleExplanations, ...result.uncertainty].join("\n"),
  );
  // Every numeric claim must appear in (or derive within tolerance from) the
  // evidence packet — including whole-number percentages and counts.
  const ungrounded = candidateNumbers.filter((candidate) => !isNumberGrounded(candidate, allowed));
  if (ungrounded.length) return null;

  return result;
}

async function callLlm(packet, question, history) {
  const messages = [
    {
      role: "system",
      content:
        "You are the MarketProof evidence explainer. Explain only the structured verification evidence provided. Never invent prices, liquidity, transactions, timestamps or verification results. Distinguish facts (blockchain or provider-returned values), observations (engine classifications/calculations), possible explanations (labelled hypotheses, not conclusions) and uncertainty (missing or limited evidence). Do not claim same-provider pools independently verify the provider. Do not give financial advice or price predictions. Suggest additional checks only. Return JSON only with keys answer,facts,observations,possibleExplanations,uncertainty,suggestedChecks,citedFindingIds. Cite only finding IDs present in evidence.",
    },
    ...history.slice(-6).map((item) => ({ role: item.role, content: truncate(item.content, 1500) })),
    {
      role: "user",
      content: `${question}\n\nEVIDENCE_JSON:\n${JSON.stringify(packet)}`,
    },
  ];

  const { payload } = await fetchJson(`${env.llm.baseUrl}/chat/completions`, {
    provider: "LLM",
    method: "POST",
    timeoutMs: env.llm.timeoutMs,
    retries: 0,
    headers: { Authorization: `Bearer ${env.llm.apiKey}` },
    body: JSON.stringify({
      model: env.llm.model,
      messages,
      temperature: 0.2,
      max_tokens: env.llm.maxTokens,
    }),
  });
  return payload?.choices?.[0]?.message?.content || null;
}

export async function askReportAgent(report, { question = "", history = [] } = {}) {
  const packet = buildEvidencePacket(report);
  if (!env.llm.enabled) {
    return buildFallbackAnswer(report, { question, fallbackReason: "llm_not_configured" });
  }

  try {
    const content = await callLlm(packet, question, Array.isArray(history) ? history : []);
    const parsed = parseModelAnswer(content, packet);
    if (!parsed) {
      logger.warn("LLM agent output failed parsing or grounding checks; using evidence summary", {
        tokenId: report?.id || null,
      });
      return buildFallbackAnswer(report, { question, fallbackReason: "llm_output_failed_grounding" });
    }
    const byId = new Map(packet.findings.map((finding) => [finding.id, finding]));
    return {
      ...parsed,
      missingInformation: packet.completeness?.missingFields || [],
      evidenceUsed: parsed.citedFindingIds.map((id) => byId.get(id)).filter(Boolean),
      mode: "llm",
      provider: "openai-compatible",
      model: env.llm.model,
      fallbackReason: null,
      grounding: { checked: true, citationsValid: true },
      report: reportSummaryForAgent(report, packet),
      generatedAt: new Date().toISOString(),
    };
  } catch (error) {
    logger.warn("LLM agent call failed; using deterministic evidence summary", {
      tokenId: report?.id || null,
      error: safeError(error),
    });
    return buildFallbackAnswer(report, { question, fallbackReason: "llm_unavailable" });
  }
}

export function agentStatus() {
  return {
    enabled: env.llm.enabled,
    mode: env.llm.enabled ? "llm" : "deterministic-evidence-summary",
    provider: env.llm.enabled ? "openai-compatible" : "marketproof-verification-engine",
    model: env.llm.enabled ? env.llm.model : null,
    configured: env.llm.enabled,
  };
}
