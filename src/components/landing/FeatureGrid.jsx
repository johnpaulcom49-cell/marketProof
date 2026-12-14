import {
  Activity,
  Droplets,
  FileText,
  Fingerprint,
  TimerReset,
  Waypoints,
} from "lucide-react";
import { SectionHeading } from "../ui.jsx";

const FEATURES = [
  {
    icon: Fingerprint,
    title: "Token identity resolution",
    body: "Compare a submitted ticker with the resolved mint, on-chain mint facts and any external metadata that is available.",
    label: "Solana RPC",
  },
  {
    icon: TimerReset,
    title: "Price freshness",
    body: "See the age of returned price observations and compare them with timestamps available for returned pools.",
    label: "Update cadence",
  },
  {
    icon: Droplets,
    title: "Liquidity depth",
    body: "Review returned pool reserves and their distribution. Execution slippage is not estimated without quote or depth data.",
    label: "Pool analysis",
  },
  {
    icon: Activity,
    title: "Trading activity quality",
    body: "Review reported volume, buy/sell counts and returned-pool concentration. Unusual patterns are observations, not proof of intent.",
    label: "Volume integrity",
  },
  {
    icon: Waypoints,
    title: "Pool price dispersion",
    body: "Compare returned pool-price observations within the provider snapshot. This does not independently verify the provider's underlying data.",
    label: "Snapshot consistency",
  },
  {
    icon: FileText,
    title: "Evidence-backed reports",
    body: "Share a report that explains the verdict, the checks behind it, the confidence level and the limits of the data available.",
    label: "Report format",
  },
];

export default function FeatureGrid() {
  return (
    <section id="features" className="scroll-mt-20 border-b border-line-soft bg-ink-900/35">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <SectionHeading
          eyebrow="Product capabilities"
          title="Six checks. One clear picture of data reliability."
          description="Each check answers a specific question about the freshness, consistency and completeness of the returned market data."
        />

        <div className="mt-10 grid gap-px overflow-hidden rounded-lg border border-line-soft bg-line-soft sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <article
              key={feature.title}
              className="group bg-ink-850 p-5 transition hover:bg-ink-800/80 sm:p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-md border border-line bg-ink-900 text-mint-400">
                  <feature.icon className="h-4.5 w-4.5" aria-hidden />
                </span>
                <span className="font-mono text-[10px] tracking-wide text-faint uppercase">
                  {feature.label}
                </span>
              </div>
              <h3 className="mt-4 text-sm font-semibold text-paper">{feature.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-muted">{feature.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
