/** Display formatting helpers. All API money values are denominated in USD. */
export const NGN_PER_USD_SAMPLE = 1550; // Fixed display rate — not a live FX quote.

export function compactUSD(value, currency = "USD") {
  if (value == null || Number.isNaN(value)) return "—";
  const converted = currency === "NGN" ? value * NGN_PER_USD_SAMPLE : value;
  const symbol = currency === "NGN" ? "₦" : "$";
  if (Math.abs(converted) >= 1e9) return `${symbol}${(converted / 1e9).toFixed(2)}B`;
  if (Math.abs(converted) >= 1e6) return `${symbol}${(converted / 1e6).toFixed(2)}M`;
  if (Math.abs(converted) >= 1e3) return `${symbol}${(converted / 1e3).toFixed(1)}K`;
  return `${symbol}${converted.toFixed(2)}`;
}

export function priceUSD(value, currency = "USD") {
  if (value == null) return "—";
  const converted = currency === "NGN" ? value * NGN_PER_USD_SAMPLE : value;
  const symbol = currency === "NGN" ? "₦" : "$";
  const decimals = converted >= 1000 ? 2 : converted >= 1 ? 2 : converted >= 0.01 ? 4 : 6;
  return `${symbol}${converted.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function pct(value, signed = true) {
  if (value == null) return "—";
  const sign = signed && value > 0 ? "+" : "";
  return `${sign}${value.toFixed(1)}%`;
}

export function compactNumber(value) {
  if (value == null || Number.isNaN(value)) return "—";
  if (Math.abs(value) >= 1e9) return `${(value / 1e9).toFixed(2)}B`;
  if (Math.abs(value) >= 1e6) return `${(value / 1e6).toFixed(2)}M`;
  if (Math.abs(value) >= 1e3) return `${(value / 1e3).toFixed(1)}K`;
  return value.toLocaleString("en-US");
}

export function shortAddress(address, head = 6, tail = 4) {
  if (!address || address.length <= head + tail + 1) return address || "—";
  return `${address.slice(0, head)}…${address.slice(-tail)}`;
}

export function timeAgo(minutes) {
  if (minutes == null) return "—";
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${Math.round(minutes)}m ago`;
  const h = minutes / 60;
  if (h < 24) return `${h.toFixed(h < 10 ? 1 : 0)}h ago`;
  return `${(h / 24).toFixed(1)}d ago`;
}

/** Age of a recent-investigation entry in minutes (supports stored timestamps and legacy offsets). */
export function entryAgeMins(entry) {
  if (entry?.at) return Math.max(0, (Date.now() - entry.at) / 60_000);
  return entry?.atMinsAgo ?? 0;
}

/** Max-min spread across source prices, as a percentage of the lowest price. */
export function sourceSpread(sources = []) {
  const prices = sources.map((s) => s.priceUSD).filter((p) => Number.isFinite(p));
  if (prices.length < 2) return 0;
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  if (min === 0) return 0;
  return ((max - min) / min) * 100;
}
