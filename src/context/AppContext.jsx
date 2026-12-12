/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  addWatchlistItem,
  listWatchlist,
  removeWatchlistItem,
  updateProfile as syncProfile,
} from "../services/api.js";

const AppContext = createContext(null);

const KEYS = {
  watchlist: "mp-watchlist",
  recent: "mp-recent",
  settings: "mp-settings",
  profile: "mp-profile",
};

const load = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};
const save = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable — session-only state */
  }
};

export const DEFAULT_SETTINGS = {
  currency: "USD", // "USD" | "NGN" — affects display formatting app-wide
  emailAlerts: true,
  stalePriceAlertMins: 15,
  spreadAlertPct: 1,
  monitoringEnabled: true,
  pollingIntervalMinutes: 15,
  priceChangeAlertPct: 5,
  liquidityDecreaseAlertPct: 20,
  volumeChangeAlertPct: 100,
  weeklyDigest: false,
};
export const DEFAULT_PROFILE = {
  name: "",
  email: "",
  role: "",
};

/** Compact snapshot stored in local history so recents survive a reload. */
const tokenSummary = (token) => ({
  id: token.id,
  symbol: token.symbol,
  name: token.name,
  mint: token.mint,
  priceUSD: token.priceUSD ?? null,
  change24h: token.change24h ?? null,
  volume24hUSD: token.volume24hUSD ?? null,
  liquidityUSD: token.liquidityUSD ?? null,
  marketCapUSD: token.marketCapUSD ?? null,
  score: token.score ?? null,
  confidence: token.confidence ?? null,
  verdict: token.verdict ?? null,
  updatedMinsAgo: token.updatedMinsAgo ?? null,
  spark: Array.isArray(token.spark) ? token.spark.slice(-22) : [],
});

export function AppProvider({ children }) {
  const [hasStoredWatchlist] = useState(
    () => typeof localStorage !== "undefined" && localStorage.getItem(KEYS.watchlist) !== null,
  );
  const [watchlist, setWatchlist] = useState(() => load(KEYS.watchlist, []));
  const [recent, setRecent] = useState(() => load(KEYS.recent, []));
  const [settings, setSettingsState] = useState(() => ({
    ...DEFAULT_SETTINGS,
    ...load(KEYS.settings, {}),
  }));
  const [profile, setProfile] = useState(() => ({
    ...DEFAULT_PROFILE,
    ...load(KEYS.profile, {}),
  }));

  useEffect(() => save(KEYS.watchlist, watchlist), [watchlist]);
  useEffect(() => save(KEYS.recent, recent), [recent]);
  useEffect(() => save(KEYS.settings, settings), [settings]);
  useEffect(() => save(KEYS.profile, profile), [profile]);

  // First visit: hydrate the watchlist from the server so a persisted
  // workspace follows the account. Local edits afterwards win.
  useEffect(() => {
    if (hasStoredWatchlist) return undefined;
    let active = true;
    listWatchlist()
      .then((items) => {
        if (!active || !Array.isArray(items) || !items.length) return;
        setWatchlist(items.map((item) => item.tokenId));
      })
      .catch(() => {
        /* offline — keep the empty local watchlist */
      });
    return () => {
      active = false;
    };
  }, [hasStoredWatchlist]);

  const toggleWatch = useCallback(
    (token) => {
      const tokenId = typeof token === "string" ? token : token?.id;
      if (!tokenId) return;
      const exists = watchlist.includes(tokenId);
      setWatchlist(exists ? watchlist.filter((id) => id !== tokenId) : [...watchlist, tokenId]);
      // Best-effort persistence; the UI stays responsive if the API is down.
      if (exists) removeWatchlistItem(tokenId).catch(() => {});
      else addWatchlistItem(token).catch(() => {});
    },
    [watchlist],
  );

  const isWatched = useCallback((tokenId) => watchlist.includes(tokenId), [watchlist]);

  const recordInvestigation = useCallback((token) => {
    if (!token?.id) return;
    const entry = { tokenId: token.id, at: Date.now(), token: tokenSummary(token) };
    setRecent((prev) => [entry, ...prev.filter((item) => item.tokenId !== token.id)].slice(0, 8));
  }, []);

  const setSettings = useCallback((patch) => {
    setSettingsState((prev) => ({ ...prev, ...patch }));
  }, []);

  const updateProfile = useCallback((patch) => {
    setProfile((prev) => ({ ...prev, ...patch }));
    syncProfile(patch).catch(() => {});
  }, []);

  const resetLocalData = useCallback(() => {
    setWatchlist([]);
    setRecent([]);
    setSettingsState(DEFAULT_SETTINGS);
    setProfile(DEFAULT_PROFILE);
  }, []);

  const value = useMemo(
    () => ({
      watchlist,
      toggleWatch,
      isWatched,
      recent,
      recordInvestigation,
      settings,
      setSettings,
      updateSettings: setSettings,
      profile,
      setProfile,
      updateProfile,
      resetLocalData,
      resetDemoData: resetLocalData,
      currency: settings.currency,
    }),
    [
      watchlist,
      toggleWatch,
      isWatched,
      recent,
      recordInvestigation,
      settings,
      setSettings,
      profile,
      updateProfile,
      resetLocalData,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside <AppProvider>");
  return ctx;
}
