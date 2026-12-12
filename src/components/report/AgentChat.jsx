import { useMemo, useState } from "react";
import { Bot, CircleAlert, RotateCcw, Send } from "lucide-react";
import { Card, CardHeader, StatusPill } from "../ui.jsx";
import { askReportAgent } from "../../services/api.js";
import { checkClassification } from "../../lib/verdict.js";

const SECTION_LABELS = [
  ["facts", "Facts"],
  ["observations", "Observations"],
  ["possibleExplanations", "Possible explanations"],
  ["uncertainty", "Uncertainty"],
  ["suggestedChecks", "Suggested checks"],
];

function AssistantAnswer({ answer }) {
  if (!answer) return null;
  const hasSections = SECTION_LABELS.some(([key]) => answer[key]?.length);
  return (
    <div className="space-y-3">
      {hasSections ? (
        SECTION_LABELS.map(([key, label]) =>
          answer[key]?.length ? (
            <div key={key}>
              <p className="text-[10px] font-semibold tracking-[0.12em] text-faint uppercase">{label}</p>
              <ul className="mt-1 space-y-1">
                {answer[key].map((line, index) => (
                  <li key={`${key}-${index}`} className="flex gap-2 text-xs leading-relaxed text-muted">
                    <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-faint" aria-hidden />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null,
        )
      ) : (
        <p className="text-xs leading-relaxed whitespace-pre-wrap text-muted">{answer.answer}</p>
      )}

      {answer.missingInformation?.length > 0 && (
        <p className="text-[11px] leading-relaxed text-faint">
          Missing: {answer.missingInformation.join(", ")}
        </p>
      )}

      {answer.evidenceUsed?.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {answer.evidenceUsed.map((finding) => (
            <span
              key={finding.id}
              className="inline-flex items-center gap-1.5 rounded border border-line bg-ink-900 px-1.5 py-0.5 text-[9px] font-medium text-muted"
              title={finding.summary || finding.name}
            >
              {finding.name}
              <StatusPill status={finding.classification || checkClassification(finding)} />
            </span>
          ))}
        </div>
      )}

      <p className="border-t border-line-soft pt-2 text-[10px] text-faint">
        {answer.mode === "llm"
          ? `LLM explanation · ${answer.model || "configured model"} · grounded in cited findings`
          : `Evidence summary${
              answer.fallbackReason === "llm_not_configured"
                ? " · LLM not configured on the server"
                : answer.fallbackReason
                  ? " · LLM output unavailable, deterministic fallback"
                  : ""
            }`}
        {answer.generatedAt ? ` · ${new Date(answer.generatedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false })}` : ""}
      </p>
    </div>
  );
}

export default function AgentChat({ token }) {
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lastFailed, setLastFailed] = useState(null);

  const flagged = useMemo(
    () =>
      (token?.checks || []).find(
        (check) => ["attention_required", "warning"].includes(checkClassification(check)),
      ),
    [token],
  );

  const suggestions = useMemo(() => {
    const items = [
      "Explain this report in simple language",
      "What information is missing?",
      "Why do pool prices differ?",
      "Summarize the trading activity",
    ];
    if (flagged) items.splice(1, 0, `Why was “${flagged.name}” flagged?`);
    return items;
  }, [flagged]);

  const ask = async (rawQuestion, { isRetry = false } = {}) => {
    const text = rawQuestion.trim();
    if (!text || loading) return;
    const history = messages.slice(-6).map((message) => ({
      role: message.role,
      content: message.role === "assistant" ? message.answer?.answer || message.content : message.content,
    }));
    if (!isRetry) setMessages((prev) => [...prev, { role: "user", content: text }]);
    setLoading(true);
    setError(null);
    setLastFailed(null);
    try {
      const answer = await askReportAgent(token.id, { question: text, history });
      setMessages((prev) => [...prev, { role: "assistant", content: answer.answer || "", answer }]);
      setQuestion("");
    } catch (err) {
      setError(err.message || "The agent could not answer right now.");
      setLastFailed(text);
    } finally {
      setLoading(false);
    }
  };

  const submit = (event) => {
    event.preventDefault();
    ask(question);
  };

  return (
    <Card id="agent" className="scroll-mt-24 overflow-hidden">
      <CardHeader
        title="Ask about this investigation"
        subtitle="Evidence-grounded explanations from the verification findings — the agent does not fetch or alter market data"
        action={
          <span className="inline-flex items-center gap-1.5 rounded border border-mint-400/25 bg-mint-400/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-mint-300 uppercase">
            <Bot className="h-3 w-3" aria-hidden /> Agent
          </span>
        }
      />

      <div className="space-y-4 px-5 py-4">
        {messages.length === 0 && !loading && (
          <p className="text-xs leading-relaxed text-muted">
            Ask why a finding was flagged, what is missing, or how price and liquidity differences should be
            interpreted. Answers distinguish facts, observations, possible explanations and uncertainty, and cite
            the findings they use.
          </p>
        )}

        <div className="space-y-3" aria-live="polite">
          {messages.map((message, index) =>
            message.role === "user" ? (
              <div key={`user-${index}`} className="flex justify-end">
                <p className="max-w-[85%] rounded-lg rounded-br-sm bg-mint-400/15 px-3.5 py-2.5 text-xs leading-relaxed text-paper">
                  {message.content}
                </p>
              </div>
            ) : (
              <div key={`assistant-${index}`} className="max-w-[95%] rounded-lg rounded-bl-sm border border-line-soft bg-ink-900 px-4 py-3">
                <AssistantAnswer answer={message.answer} />
              </div>
            ),
          )}
          {loading && (
            <div className="flex items-center gap-2 text-xs text-muted">
              <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-mint-400" aria-hidden />
              Agent is checking the evidence packet…
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              disabled={loading}
              onClick={() => ask(suggestion)}
              className="rounded border border-line bg-ink-900 px-2 py-1 text-[11px] text-muted transition hover:border-mint-400/40 hover:text-mint-300 disabled:opacity-50"
            >
              {suggestion}
            </button>
          ))}
        </div>

        {error && (
          <div className="flex items-start justify-between gap-3 rounded-md border border-red-fail/25 bg-red-fail/[0.06] px-3.5 py-2.5 text-xs text-red-fail">
            <span className="inline-flex items-start gap-2">
              <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              {error}
            </span>
            {lastFailed && (
              <button
                type="button"
                onClick={() => ask(lastFailed, { isRetry: true })}
                className="inline-flex shrink-0 items-center gap-1 font-semibold hover:text-paper"
              >
                <RotateCcw className="h-3 w-3" aria-hidden /> Retry
              </button>
            )}
          </div>
        )}

        <form onSubmit={submit} className="flex gap-2">
          <label htmlFor="agent-question" className="sr-only">
            Ask about this investigation
          </label>
          <input
            id="agent-question"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            disabled={loading}
            maxLength={1000}
            placeholder={`Ask about ${token.symbol}…`}
            className="min-w-0 flex-1 rounded-md border border-line bg-ink-900 px-3 py-2.5 text-sm text-paper placeholder:text-faint focus:border-mint-400/60 focus:ring-1 focus:ring-mint-400/20 focus:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-mint-400 px-4 py-2.5 text-sm font-semibold text-ink-950 transition hover:bg-mint-300 disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden /> Ask
          </button>
        </form>

        <p className="text-[10px] leading-relaxed text-faint">
          The agent explains the verification engine&apos;s findings only. It does not predict prices or provide
          financial advice.
        </p>
      </div>
    </Card>
  );
}
