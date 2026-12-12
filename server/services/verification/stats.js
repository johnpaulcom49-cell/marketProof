import { asNumber } from "../../utils/normalize.js";

export const num = (value) => {
  const parsed = asNumber(value);
  return parsed === null ? null : parsed;
};

export const finiteValues = (values = []) =>
  values.map((value) => num(value)).filter((value) => value !== null && Number.isFinite(value));

export function median(values = []) {
  const clean = finiteValues(values).sort((a, b) => a - b);
  if (!clean.length) return null;
  const mid = Math.floor(clean.length / 2);
  return clean.length % 2 ? clean[mid] : (clean[mid - 1] + clean[mid]) / 2;
}

export function mean(values = []) {
  const clean = finiteValues(values);
  if (!clean.length) return null;
  return clean.reduce((sum, value) => sum + value, 0) / clean.length;
}

export function medianAbsoluteDeviation(values = [], medianValue = median(values)) {
  if (medianValue === null) return null;
  const deviations = finiteValues(values).map((value) => Math.abs(value - medianValue));
  return median(deviations);
}

/**
 * Robust outlier test against a baseline series.
 *
 * Uses a modified z-score based on the median absolute deviation (MAD). When
 * MAD is zero, any deviation from a constant baseline is reported as an
 * outlier with `z: null` because a finite z-score cannot be calculated.
 */
export function robustOutlier(current, baseline = [], zThreshold = 5) {
  const value = num(current);
  const cleanBaseline = finiteValues(baseline);
  if (value === null || cleanBaseline.length < 3) {
    return {
      isOutlier: false,
      z: null,
      median: median(cleanBaseline),
      mad: null,
      scaledMad: null,
      baselineCount: cleanBaseline.length,
      insufficientBaseline: true,
    };
  }

  const med = median(cleanBaseline);
  const mad = medianAbsoluteDeviation(cleanBaseline, med);
  const scaledMad = mad === null ? null : 1.4826 * mad;

  if (scaledMad === 0) {
    return {
      isOutlier: value !== med,
      z: value === med ? 0 : null,
      median: med,
      mad,
      scaledMad,
      baselineCount: cleanBaseline.length,
      insufficientBaseline: false,
    };
  }

  const z = scaledMad ? (value - med) / scaledMad : null;
  return {
    isOutlier: z !== null && Math.abs(z) >= zThreshold,
    z,
    median: med,
    mad,
    scaledMad,
    baselineCount: cleanBaseline.length,
    insufficientBaseline: false,
  };
}

/** Concentration over non-negative returned values. */
export function concentration(entries = []) {
  const rows = entries
    .map((entry) => ({ ...entry, value: num(entry.value) }))
    .filter((entry) => entry.value !== null && entry.value >= 0)
    .sort((a, b) => b.value - a.value);
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  if (!rows.length || total <= 0) {
    return {
      total: null,
      count: rows.length,
      top: null,
      topSharePct: null,
      hhi: null,
      effectiveCount: null,
      shares: [],
    };
  }

  const shares = rows.map((row) => ({
    ...row,
    sharePct: (row.value / total) * 100,
  }));
  const hhi = shares.reduce((sum, row) => {
    const share = row.sharePct / 100;
    return sum + share * share;
  }, 0);

  return {
    total,
    count: rows.length,
    top: shares[0],
    topSharePct: shares[0].sharePct,
    hhi,
    effectiveCount: hhi > 0 ? 1 / hhi : null,
    shares,
  };
}

export function deviationPct(value, reference) {
  const current = num(value);
  const ref = num(reference);
  if (current === null || ref === null || ref === 0) return null;
  return (Math.abs(current - ref) / Math.abs(ref)) * 100;
}

export function spreadAroundMedian(values = []) {
  const clean = finiteValues(values).filter((value) => value > 0);
  if (!clean.length) {
    return { count: 0, min: null, max: null, median: null, spreadPct: null, maxDeviationPct: null };
  }
  const med = median(clean);
  const min = Math.min(...clean);
  const max = Math.max(...clean);
  return {
    count: clean.length,
    min,
    max,
    median: med,
    spreadPct: med ? ((max - min) / Math.abs(med)) * 100 : null,
    maxDeviationPct: med ? Math.max(...clean.map((value) => deviationPct(value, med))) : null,
  };
}

export function ageMinutesAt(timestampSeconds, nowMs = Date.now()) {
  const value = num(timestampSeconds);
  if (value === null) return null;
  const ms = value > 10_000_000_000 ? value : value * 1000;
  return Math.max(0, (nowMs - ms) / 60_000);
}

export function isoAt(timestampSeconds) {
  const value = num(timestampSeconds);
  if (value === null) return null;
  const ms = value > 10_000_000_000 ? value : value * 1000;
  const date = new Date(ms);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function pctChange(latest, earlier) {
  const current = num(latest);
  const previous = num(earlier);
  if (current === null || previous === null || previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

export const candleBucketSeconds = (timeframe = "hour") =>
  ({ minute: 60, hour: 3600, day: 86400 })[timeframe] ?? 3600;
