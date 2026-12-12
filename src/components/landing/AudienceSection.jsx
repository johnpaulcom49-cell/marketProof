import { Link } from "react-router-dom";
import { ArrowRight, Bot, Code2, GraduationCap, Landmark, Wallet } from "lucide-react";
import { SectionHeading } from "../ui.jsx";

const AUDIENCES = [
  {
    icon: Wallet,
    title: "Everyday traders",
    body: "Check a token before acting on a price — especially during fast moves, listings or airdrops when stale data is most dangerous.",
    tag: "Pre-trade check",
  },
  {
    icon: Landmark,
    title: "Nigerian crypto users",
    body: "Read reliability signals in USD or NGN and get plain-language context for volatile or thin markets where local access can be costly.",
    tag: "USD / NGN display",
  },
  {
    icon: Code2,
    title: "Blockchain developers",
    body: "Debug price feeds, confirm mints and inspect source disagreement before shipping a wallet, bot or trading integration.",
    tag: "Structured evidence",
  },
  {
    icon: GraduationCap,
    title: "Researchers & analysts",
    body: "Collect consistent, timestamped checks for studies of market-data quality across Solana tokens and venues.",
    tag: "Repeatable method",
  },
  {
    icon: Bot,
    title: "AI agents & bots",
    body: "Request a machine-readable verification report through the API before acting on market data or answering a user.",
    tag: "API-first",
  },
];

export default function AudienceSection() {
  return (
    <section id="who" className="scroll-mt-20 border-b border-line-soft bg-ink-900/35">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.82fr_1.18fr] lg:gap-14 lg:py-20">
        <div>
          <SectionHeading
            eyebrow="Who it's for"
            title="Built for anyone who has ever asked: is this price real?"
            description="MarketProof is not a trading terminal and does not tell you what to buy. It verifies whether the market information you already have is coherent, current and supported."
          />
          <div className="mt-6 flex flex-wrap gap-2 text-[11px] text-muted">
            <span className="rounded border border-line bg-ink-850 px-2.5 py-1">Solana</span>
            <span className="rounded border border-line bg-ink-850 px-2.5 py-1">Evidence-first</span>
            <span className="rounded border border-line bg-ink-850 px-2.5 py-1">Human readable</span>
            <span className="rounded border border-line bg-ink-850 px-2.5 py-1">Agent ready</span>
          </div>
          <Link
            to="/app/investigate"
            className="mt-7 inline-flex items-center gap-1.5 text-sm font-semibold text-mint-300 transition hover:text-mint-200"
          >
            Investigate a token <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>

        <div className="overflow-hidden rounded-lg border border-line-soft bg-ink-850">
          <ul className="divide-y divide-line-soft">
            {AUDIENCES.map((audience) => (
              <li key={audience.title} className="flex items-start gap-4 px-5 py-4 sm:px-6">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line bg-ink-900 text-mint-400">
                  <audience.icon className="h-4 w-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <h3 className="text-sm font-semibold text-paper">{audience.title}</h3>
                    <span className="rounded border border-line-soft bg-ink-900 px-1.5 py-0.5 font-mono text-[9px] tracking-wide text-faint uppercase">
                      {audience.tag}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{audience.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
