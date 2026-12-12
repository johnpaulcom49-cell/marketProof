import { FileText, Layers, ScanSearch, Waypoints } from "lucide-react";
import { SectionHeading } from "../ui.jsx";

const STEPS = [
  {
    number: "01",
    icon: ScanSearch,
    title: "Resolve the token",
    body: "Match the supplied ticker or mint against canonical token identities on Solana. Detect impostor mints and unresolved metadata before going further.",
  },
  {
    number: "02",
    icon: Layers,
    title: "Collect market data",
    body: "Pull price, volume, liquidity and update times from market aggregators, DEX pools and Solana RPC through a single normalised data layer.",
  },
  {
    number: "03",
    icon: Waypoints,
    title: "Cross-check the evidence",
    body: "Compare source freshness, spread, pool depth and volume concentration. Each signal is scored and every disagreement is recorded.",
  },
  {
    number: "04",
    icon: FileText,
    title: "Issue the report",
    body: "Get a plain-language verdict with per-check evidence, a confidence level and the limitations of what could be verified.",
  },
];

const TONES = [
  {
    range: "80–100",
    label: "Strong",
    tone: "text-mint-300",
    border: "border-mint-400/25",
    bg: "bg-mint-400/[0.06]",
    body: "Identity is confirmed, prices are fresh and sources broadly agree. The data is usable with normal caution.",
  },
  {
    range: "65–79",
    label: "Caution",
    tone: "text-amber-warn",
    border: "border-amber-warn/25",
    bg: "bg-amber-warn/[0.06]",
    body: "One or more signals are outside preferred thresholds. Treat the displayed market data as usable but not authoritative.",
  },
  {
    range: "0–64",
    label: "Weak",
    tone: "text-red-fail",
    border: "border-red-fail/25",
    bg: "bg-red-fail/[0.06]",
    body: "Material disagreement, staleness or thin liquidity. The displayed data may misrepresent the current market.",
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
            <h3 className="text-sm font-semibold text-paper">What the quality score means</h3>
            <p className="text-[11px] text-faint">
              A score describes data reliability — never price direction.
            </p>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {TONES.map((tone) => (
              <div key={tone.label} className={`rounded-md border ${tone.border} ${tone.bg} p-4`}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className={`text-sm font-semibold ${tone.tone}`}>{tone.label}</span>
                  <span className="font-mono text-[11px] text-faint">{tone.range}</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted">{tone.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
