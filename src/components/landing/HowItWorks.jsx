import { FileText, Layers, ScanSearch, Waypoints } from "lucide-react";
import { SectionHeading } from "../ui.jsx";

const STEPS = [
  {
    number: "01",
    icon: ScanSearch,
    title: "Resolve the token",
    body: "Resolve a supplied ticker or mint against the canonical registry, then check the account and token program directly with Solana RPC.",
  },
  {
    number: "02",
    icon: Layers,
    title: "Collect market data",
    body: "Collect market price, pool, volume and timestamp observations from the configured onchain market provider, alongside mint facts from Solana RPC.",
  },
  {
    number: "03",
    icon: Waypoints,
    title: "Evaluate the evidence",
    body: "Evaluate returned timestamps, pool-price dispersion, reserve distribution and activity against documented workspace bands. Pool dispersion does not independently verify the provider.",
  },
  {
    number: "04",
    icon: FileText,
    title: "Issue the report",
    body: "Get classified findings with evidence, collection times, data gaps and limitations. Missing data is not treated as a token failure.",
  },
];

const CLASSIFICATIONS = [
  {
    label: "Verified",
    tone: "text-mint-300",
    border: "border-mint-400/25",
    bg: "bg-mint-400/[0.06]",
    body: "The collected evidence met the documented band for this check. This describes the observed snapshot only.",
  },
  {
    label: "Attention required",
    tone: "text-red-fail",
    border: "border-red-fail/25",
    bg: "bg-red-fail/[0.06]",
    body: "The collected evidence contradicted a documented band or needs review. It does not establish fraud or intent.",
  },
  {
    label: "Warning",
    tone: "text-amber-warn",
    border: "border-amber-warn/25",
    bg: "bg-amber-warn/[0.06]",
    body: "A measured condition is notable, such as concentration or an outlier. It is descriptive, not a safety verdict.",
  },
  {
    label: "Not enough data / Not checked",
    tone: "text-faint",
    border: "border-line",
    bg: "bg-ink-850",
    body: "A source or required field was unavailable. The result is unknown, not evidence that the token or market failed.",
  },
];

export default function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-20 border-b border-line-soft">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <SectionHeading
          eyebrow="How verification works"
          title="From mint address to a verdict you can defend."
          description="Verification is not a single price lookup. MarketProof follows a repeatable evidence chain, shows what it checked and tells you where it could not be certain."
        />

        <div className="mt-10 grid gap-px overflow-hidden rounded-lg border border-line-soft bg-line-soft sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step) => (
            <div key={step.number} className="relative bg-ink-850 p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold text-mint-400">
                  {step.number}
                </span>
                <step.icon className="h-5 w-5 text-faint" aria-hidden />
              </div>
              <h3 className="mt-5 text-sm font-semibold text-paper">{step.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-muted">{step.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-10">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-paper">How to read classifications</h3>
            <p className="text-[11px] text-faint">
              Thresholds are documented and may use workspace preferences; there is no universal trust score.
            </p>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CLASSIFICATIONS.map((tone) => (
              <div key={tone.label} className={`rounded-md border ${tone.border} ${tone.bg} p-4`}>
                <span className={`text-sm font-semibold ${tone.tone}`}>{tone.label}</span>
                <p className="mt-2 text-xs leading-relaxed text-muted">{tone.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
