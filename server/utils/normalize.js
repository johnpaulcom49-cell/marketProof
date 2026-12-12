export const asNumber = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export const asInteger = (value) => {
  const parsed = asNumber(value);
  return parsed === null ? null : Math.trunc(parsed);
};

export const asBoolean = (value) => {
  if (typeof value === "boolean") return value;
  if (value === "true" || value === "yes") return true;
  if (value === "false" || value === "no") return false;
  return null;
};

/** Treat provider placeholders such as "no"/"none" as an absent authority. */
export const asAuthority = (value) => {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  if (!text || ["no", "none", "null", "false", "renounced"].includes(text.toLowerCase())) {
    return null;
  }
  return text;
};

export const clamp = (value, min = 0, max = 100) =>
  Math.max(min, Math.min(max, Math.round(value)));

export const pctDiff = (a, b) => {
  if (a === null || b === null || !b) return null;
  return Math.abs(a - b) / Math.abs(b) * 100;
};

export const minutesSince = (timestampSeconds) => {
  const value = asNumber(timestampSeconds);
  if (!value) return null;
  const ms = value > 10_000_000_000 ? value : value * 1000;
  return Math.max(0, Math.round((Date.now() - ms) / 60_000));
};

export const isoFromUnix = (timestampSeconds) => {
  const value = asNumber(timestampSeconds);
  if (!value) return null;
  return new Date(value * 1000).toISOString();
};

export const shortAddress = (address, head = 4, tail = 4) => {
  if (!address || address.length <= head + tail + 3) return address || "";
  return `${address.slice(0, head)}…${address.slice(-tail)}`;
};
