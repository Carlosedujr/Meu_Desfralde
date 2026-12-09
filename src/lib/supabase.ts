"use client";

import { createClient, SupabaseClient } from "@supabase/supabase-js";

// Lazy Supabase client. Created only if env vars are present and well-formed.
// Otherwise the rest of the app falls back to the localStorage mock layer.

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(
  SUPABASE_URL &&
    SUPABASE_ANON_KEY &&
    SUPABASE_URL.startsWith("http") &&
    SUPABASE_ANON_KEY.length > 10
);

let _client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (_client) return _client;
  _client = createClient(SUPABASE_URL as string, SUPABASE_ANON_KEY as string, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      storageKey: "meu_desfralde_supabase_auth",
    },
  });
  return _client;
}
