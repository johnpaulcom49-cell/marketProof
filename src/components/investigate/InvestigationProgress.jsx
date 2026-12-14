import { useEffect, useState } from "react";
import { Check, LoaderCircle, ScanSearch } from "lucide-react";
import { Card } from "../ui.jsx";

const STEPS = [
  "Resolve mint address and token metadata",
  "Retrieve prices, liquidity and activity",
  "Compare timestamped price and pool observations",
  "Assemble the evidence-backed report",
];

export default function InvestigationProgress({ query }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStep((current) => Math.min(current + 1, STEPS.length - 1));
    }, 170);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <Card className="rise overflow-hidden">
      <div className="relative h-0.5 w-full overflow-hidden bg-ink-700 scan-line" aria-hidden />
      <div className="grid gap-6 p-6 sm:grid-cols-[auto_1fr] sm:p-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-mint-400/25 bg-mint-400/10 text-mint-400">
          <ScanSearch className="h-6 w-6" aria-hidden />
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-paper">
              Investigating <span className="font-mono text-mint-300">{query}</span>
            </h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Reading the Solana mint account, fetching onchain market data and evaluating the
            evidence.
          </p>

          <ol className="mt-5 space-y-3">
            {STEPS.map((label, index) => {
              const complete = index < step;
              const active = index === step;
              return (
                <li key={label} className="flex items-center gap-3 text-sm">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                      complete
                        ? "border-mint-400/40 bg-mint-400/15 text-mint-300"
                        : active
                          ? "border-mint-400/40 bg-ink-850 text-mint-400"
                          : "border-line bg-ink-900 text-faint"
                    }`}
                  >
                    {complete ? (
                      <Check className="h-3 w-3" aria-hidden />
                    ) : active ? (
                      <LoaderCircle className="h-3 w-3 animate-spin" aria-hidden />
                    ) : (
                      <span className="h-1 w-1 rounded-full bg-current" aria-hidden />
                    )}
                  </span>
                  <span className={complete || active ? "text-paper" : "text-faint"}>{label}</span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </Card>
  );
}
