import { useId } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { NGN_PER_USD_SAMPLE } from "../../lib/format.js";

/** Hourly price history chart fed by live pool OHLCV candles. */
export default function PriceChart({ data, currency = "USD", height = 256 }) {
  const gradientId = useId().replace(/:/g, "");

  const fmtPrice = (value) => {
    const converted = currency === "NGN" ? value * NGN_PER_USD_SAMPLE : value;
    const prefix = currency === "NGN" ? "₦" : "$";
    const decimals = converted < 0.01 ? 8 : converted < 1 ? 4 : 2;
    return `${prefix}${converted.toLocaleString("en-US", { maximumFractionDigits: decimals })}`;
  };
  const fmtAxis = (value) => {
    const converted = currency === "NGN" ? value * NGN_PER_USD_SAMPLE : value;
    const prefix = currency === "NGN" ? "₦" : "$";
    if (Math.abs(converted) >= 1_000) return `${prefix}${(converted / 1_000).toFixed(1)}K`;
    if (Math.abs(converted) < 0.01) return `${prefix}${converted.toFixed(6)}`;
    if (Math.abs(converted) < 1) return `${prefix}${converted.toFixed(3)}`;
    return `${prefix}${converted.toFixed(converted >= 100 ? 0 : 2)}`;
  };

  return (
    <div className="w-full" style={{ height }} role="img" aria-label="24 hour price history chart">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 8, bottom: 0, left: 4 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#34d399" stopOpacity={0.2} />
              <stop offset="100%" stopColor="#34d399" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#1b2422" vertical={false} />
          <XAxis
            dataKey="t"
            tick={{ fill: "#66756f", fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: "#26302d" }}
            interval="preserveStartEnd"
            minTickGap={28}
          />
          <YAxis
            tick={{ fill: "#66756f", fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            width={62}
            tickFormatter={fmtAxis}
            domain={[
              (min) => (min >= 0 ? Math.max(0, min * 0.97) : min * 1.03),
              (max) => (max >= 0 ? max * 1.03 : max * 0.97),
            ]}
          />
          <Tooltip
            formatter={(value) => [fmtPrice(value), "Price"]}
            contentStyle={{
              background: "#121716",
              border: "1px solid #26302d",
              borderRadius: 6,
              fontSize: 12,
              color: "#e9eeeb",
              boxShadow: "0 12px 30px -18px rgba(0,0,0,.9)",
            }}
            labelStyle={{ color: "#97a49f", marginBottom: 4 }}
            cursor={{ stroke: "#34d399", strokeOpacity: 0.25 }}
          />
          <Area
            type="monotone"
            dataKey="price"
            stroke="#34d399"
            strokeWidth={1.8}
            fill={`url(#${gradientId})`}
            dot={false}
            activeDot={{ r: 3.5, fill: "#34d399", stroke: "#0b0e0d", strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
