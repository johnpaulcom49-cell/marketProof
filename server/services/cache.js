/**
 * Small in-process cache with stale-on-error support.
 *
 * Market-data providers rate limit aggressively. When a fresh request fails we
 * prefer returning the last known value and marking it `stale: true` rather than
 * failing the investigation outright. Callers always receive the age of the
 * cached value so the response can be labelled honestly.
 */
const store = new Map();
const inflight = new Map();

const DEFAULT_STALE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

export function getCached(key) {
  const entry = store.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) return null;
  return entry.value;
}

export function setCached(key, value, ttlMs) {
  if (ttlMs <= 0) return value;
  const now = Date.now();
  if (store.size > 800) {
    const oldest = store.keys().next().value;
    if (oldest) store.delete(oldest);
  }
  store.set(key, {
    value,
    cachedAt: now,
    expiresAt: now + ttlMs,
    staleUntil: now + ttlMs + DEFAULT_STALE_TTL_MS,
  });
  return value;
}

/**
 * Resolve a cache key with single-flight loading.
 * Returns { value, stale, cachedAt }.
 */
export async function resolveCached(
  key,
  ttlMs,
  loader,
  { staleTtlMs = DEFAULT_STALE_TTL_MS } = {},
) {
  const now = Date.now();
  const entry = store.get(key);

  if (entry && entry.expiresAt > now) {
    return { value: entry.value, stale: false, cachedAt: entry.cachedAt };
  }

  if (inflight.has(key)) {
    return inflight.get(key);
  }

  const task = (async () => {
    try {
      const value = await loader();
      const at = Date.now();
      store.set(key, {
        value,
        cachedAt: at,
        expiresAt: at + ttlMs,
        staleUntil: at + ttlMs + staleTtlMs,
      });
      return { value, stale: false, cachedAt: at };
    } catch (error) {
      if (entry && Date.now() < entry.staleUntil) {
        return {
          value: entry.value,
          stale: true,
          cachedAt: entry.cachedAt,
          cacheError: error,
        };
      }
      throw error;
    } finally {
      inflight.delete(key);
    }
  })();

  inflight.set(key, task);
  return task;
}

/** Value-only helper used by services that do not need cache metadata. */
export async function cached(key, ttlMs, loader, options) {
  const result = await resolveCached(key, ttlMs, loader, options);
  return result.value;
}

export function clearCache() {
  store.clear();
}

export function cacheSize() {
  return store.size;
}
