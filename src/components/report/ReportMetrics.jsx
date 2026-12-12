import { Card } from "../ui.jsx";
import { ChangeCell } from "../tokens.jsx";
import { compactNumber, compactUSD, priceUSD } from "../../lib/format.js";

export default function ReportMetrics({ token, currency }) {
  const metrics = [
    { label: "Price", value: priceUSD(token.priceUSD, currency) },
    { label: "24h change", node: <ChangeCell value={token.change24h} /> },
    { label: "24h volume", value: compactUSD(token.volume24hUSD, currency) },
    { label: "Liquidity", value: compactUSD(token.liquidityUSD, currency) },
    { label: "Market cap", value: compactUSD(token.marketCapUSD, currency) },
    { label: "Holders", value: compactNumber(token.holders) },
  ];

  return (
    <Card className="grid grid-cols-2 gap-px overflow-hidden bg-line-soft sm:grid-cols-3 lg:grid-cols-6">
      {metrics.map((metric) => (
        <div key={metric.label} className="bg-ink-850 px-4 py-3.5">
          <p className="text-[10px] font-semibold tracking-[0.12em] text-faint uppercase">
            {metric.label}
          </p>
          <div className="mt-1.5 text-sm font-semibold text-paper tabular-nums">
            {metric.node || metric.value}
          </div>
        </div>
      ))}
    </Card>
  );
}
