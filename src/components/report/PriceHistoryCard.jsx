import { useMemo, useState } from "react";
import { Clock3 } from "lucide-react";
import { Card, SegmentedControl } from "../ui.jsx";
import PriceChart from "../charts/PriceChart.jsx";
import { ChangeCell } from "../tokens.jsx";
import { priceUSD, timeAgo } from "../../lib/format.js";

const RANGES = [
  { value: "24H", label: "24H", points: 24 },
  { value: "12H", label: "12H", points: 12 },
  { value: "6H", label: "6H", points: 6 },
];

export default function PriceHistoryCard({ token, currency }) {
  const [range, setRange] = useState("24H");
  const points = RANGES.find((item) => item.value === range)?.points ?? 24;
  const data = useMemo(
    () => (token.priceHistory ?? []).slice(-points),
    [token.priceHistory, points],
  );

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line-soft px-5 py-3">
        <div>
          <h2 className="text-sm font-semibold text-paper">Price history</h2>
          <p className="text-[11px] text-faint">
            Hourly {range.toLowerCase()} series · snapshot {timeAgo(token.updatedMinsAgo)}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-sm font-semibold text-paper tabular-nums">
              {priceUSD(token.priceUSD, currency)}
            </p>
            <div className="mt-0.5 flex justify-end">
              <ChangeCell value={token.change24h} />
            </div>
          </div>
          <SegmentedControl
            label="Price history range"
            options={RANGES}
            value={range}
            onChange={setRange}
          />
        </div>
      </div>
      <div className="px-2 pt-3 pb-1">
        <PriceChart data={data} currency={currency} height={252} />
      </div>
      <div className="flex items-center gap-1.5 border-t border-line-soft px-5 py-2.5 text-[10px] text-faint">
        <Clock3 className="h-3 w-3" aria-hidden />
        Hourly candles from the deepest onchain pool. Range controls slice the series.
      </div>
    </Card>
  );
}
