import { Link } from "react-router-dom";
import { ArrowUpRight, Clock3, TriangleAlert } from "lucide-react";
import { Card, SampleBadge, SectionHeading } from "../ui.jsx";
import ReportSummary from "../ReportSummary.jsx";
import PriceChart from "../charts/PriceChart.jsx";
import SourceComparison from "../report/SourceComparison.jsx";
import { getSampleToken } from "../../data/sampleTokens.js";
import { priceUSD, sourceSpread, timeAgo } from "../../lib/format.js";

export default function SampleReportSection() {
  const token = getSampleToken("wif");
  const spread = sourceSpread(token.sources);

  return (
    <section id="sample-report" className="scroll-mt-20 border-b border-line-soft">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <SectionHeading
            eyebrow="Sample investigation"
            title="See the evidence, not just the number."
            description="This is the actual report layout, populated with demonstration data for dogwifhat (WIF). It shows how a stale feed and a 4.6% source disagreement turn into a clearly explained caution."
          />
          <SampleBadge className="mt-1" />
        </div>

        <div className="mt-10 grid items-start gap-5 lg:grid-cols-2">
          <div>
            <ReportSummary token={token} />
            <div className="mt-3 flex items-start gap-2.5 rounded-md border border-red-fail/20 bg-red-fail/[0.05] px-3.5 py-2.5">
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-fail" aria-hidden />
              <p className="text-xs leading-relaxed text-muted">
                <span className="font-semibold text-paper">Why this is marked weak:</span> the
                displayed price is {token.updatedMinsAgo} minutes old, DEX sources disagree by{" "}
                {spread.toFixed(1)}%, and liquidity is below the preferred depth for the observed
                volume.
              </p>
            </div>
          </div>

          <div className="space-y-5">
            <Card>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line-soft px-5 py-3">
                <div>
                  <h3 className="text-sm font-semibold text-paper">Price history</h3>
                  <p className="text-[11px] text-faint">
                    Sample 24-hour series · last update {timeAgo(token.updatedMinsAgo)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-paper tabular-nums">
                    {priceUSD(token.priceUSD)}
                  </p>
                  <p
                    className={`text-[11px] tabular-nums ${
                      token.change24h >= 0 ? "text-mint-300" : "text-red-fail"
                    }`}
                  >
                    {token.change24h > 0 ? "+" : ""}
                    {token.change24h}% 24h
                  </p>
                </div>
              </div>
              <div className="px-2 pt-3 pb-1">
                <PriceChart data={token.priceHistory} height={208} />
              </div>
              <div className="flex items-center gap-1.5 border-t border-line-soft px-5 py-2.5 text-[10px] text-faint">
                <Clock3 className="h-3 w-3" aria-hidden />
                Historical prices are illustrative; chart rendering is driven by sample data.
              </div>
            </Card>

            <Card className="overflow-hidden">
              <SourceComparison sources={token.sources} compact />
            </Card>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3 border-t border-line-soft pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-2xl text-xs leading-relaxed text-faint">
            Demonstration only. MarketProof reports describe data reliability. They do not predict
            prices and are not financial advice.
          </p>
          <Link
            to={`/app/report/${token.id}`}
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-mint-300 transition hover:text-mint-200"
          >
            Open the live WIF report <ArrowUpRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}
