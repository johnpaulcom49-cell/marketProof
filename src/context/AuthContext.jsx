/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  getSupabaseClient,
  supabaseAuthConfigured,
  supabaseConfigurationError,
} from "../services/supabase.js";

const AuthContext = createContext(null);
const supabase = getSupabaseClient();
const authRequired = import.meta.env.PROD || supabaseAuthConfigured || Boolean(supabaseConfigurationError);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(!authRequired);
  const [authError, setAuthError] = useState(null);

  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;
    let authEventReceived = false;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      authEventReceived = true;
      setSession(nextSession);
      setAuthError(null);
      setReady(true);
    });

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active || authEventReceived) return;
        setSession(data.session);
        setAuthError(error?.message || null);
        setReady(true);
      })
      .catch((error) => {
        if (!active) return;
        setAuthError(error.message || "Could not restore the sign-in session.");
        setReady(true);
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email, password) => {
    if (!supabase) throw new Error("Supabase Auth is not configured.");
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  }, []);

  const signUp = useCallback(async (email, password) => {
    if (!supabase) throw new Error("Supabase Auth is not configured.");
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;
    return data;
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, []);

  const value = useMemo(
    () => ({
      user: session?.user || null,
      session,
      ready,
      authError,
      authRequired,
      configured: supabaseAuthConfigured,
      configurationError: supabaseConfigurationError,
      signIn,
      signUp,
      signOut,
    }),
    [session, ready, authError, signIn, signUp, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}
