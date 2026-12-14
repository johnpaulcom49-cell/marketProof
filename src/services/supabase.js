import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL?.trim() || "";
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || "";

export const supabaseConfigurationError =
  Boolean(url) !== Boolean(anonKey)
    ? "Set both VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable account sign-in."
    : null;
export const supabaseAuthConfigured = Boolean(url && anonKey);

const client = supabaseAuthConfigured
  ? createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;

export function getSupabaseClient() {
  return client;
}

export async function getAccessToken() {
  if (!client) return null;
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  return data.session?.access_token || null;
}
