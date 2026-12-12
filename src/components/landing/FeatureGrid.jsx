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
    body: "Confirm that a ticker maps to the mint you think it does. Catch impostor tokens, swapped metadata and unresolved mint accounts.",
    label: "Solana RPC",
  },
  {
    icon: TimerReset,
    title: "Price freshness",
    body: "See when each source last updated and whether the displayed price is stale relative to pools that are actively trading.",
    label: "Update cadence",
  },
  {
    icon: Droplets,
    title: "Liquidity depth",
    body: "Measure how much liquidity actually supports the quoted price, where it sits and how much slippage a normal trade would face.",
    label: "Pool analysis",
  },
  {
    icon: Activity,
    title: "Trading activity quality",
    body: "Distinguish broad-based volume from short bursts and concentrated venues that can make a market look healthier than it is.",
    label: "Volume integrity",
  },
  {
    icon: Waypoints,
    title: "Cross-source agreement",
    body: "Compare aggregators and DEX pools side by side. Every material disagreement becomes a visible, timestamped evidence item.",
    label: "Multi-source",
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
          description="Every feature exists to answer a specific question about whether the market data in front of you can be trusted."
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
