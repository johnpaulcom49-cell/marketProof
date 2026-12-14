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
  stalePriceAlertMins: 15,
  spreadAlertPct: 1,
  monitoringEnabled: true,
  pollingIntervalMinutes: 15,
  priceChangeAlertPct: 5,
  liquidityDecreaseAlertPct: 20,
  volumeChangeAlertPct: 100,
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
  verificationStatus: token.verificationStatus ?? token.verification?.overallStatus ?? null,
  verificationStatusLabel: token.verificationStatusLabel ?? token.verification?.overallStatusLabel ?? null,
  updatedMinsAgo: token.updatedMinsAgo ?? null,
  spark: Array.isArray(token.spark) ? token.spark.slice(-22) : [],
});

export function AppProvider({ children, userId = null }) {
  const storageKeys = useMemo(
    () =>
      userId
        ? Object.fromEntries(
            Object.entries(KEYS).map(([name]) => [name, `mp-user-${userId}-${name}`]),
          )
        : KEYS,
    [userId],
  );
  const [hasStoredWatchlist] = useState(
    () => typeof localStorage !== "undefined" && localStorage.getItem(storageKeys.watchlist) !== null,
  );
  const [watchlistSyncError, setWatchlistSyncError] = useState(null);
  const [watchlist, setWatchlist] = useState(() => load(storageKeys.watchlist, []));
  const [recent, setRecent] = useState(() => load(storageKeys.recent, []));
  const [settings, setSettingsState] = useState(() => ({
    ...DEFAULT_SETTINGS,
    ...load(storageKeys.settings, {}),
  }));
  const [profile, setProfile] = useState(() => ({
    ...DEFAULT_PROFILE,
    ...load(storageKeys.profile, {}),
  }));

  useEffect(() => save(storageKeys.watchlist, watchlist), [storageKeys, watchlist]);
  useEffect(() => save(storageKeys.recent, recent), [storageKeys, recent]);
  useEffect(() => save(storageKeys.settings, settings), [storageKeys, settings]);
  useEffect(() => save(storageKeys.profile, profile), [storageKeys, profile]);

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
      .catch((error) => {
        setWatchlistSyncError(
          error.message || "The saved watchlist could not be loaded from the API.",
        );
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
      const request = exists ? removeWatchlistItem(tokenId) : addWatchlistItem(token);
      request
        .then(() => setWatchlistSyncError(null))
        .catch((error) => {
          setWatchlistSyncError(error.message || "The watchlist could not be synced to the API.");
        });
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
    return syncProfile(patch);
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
      watchlistSyncError,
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
      watchlistSyncError,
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
