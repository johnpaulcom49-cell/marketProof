export const apiMeta = (req, extra = {}) => ({
  mode: "live",
  dataMode: "live",
  requestId: req.id,
  generatedAt: new Date().toISOString(),
  ...extra,
});

export const sendData = (res, req, data, meta = {}) =>
  res.json({ data, meta: apiMeta(req, meta) });

export const providerMeta = (result = {}) => ({
  source: result.provider || null,
  sourceLabel: result.providerLabel || null,
  keyless: result.keyless ?? null,
  stale: result.stale ?? false,
  cachedAt: result.cachedAt ?? null,
});
