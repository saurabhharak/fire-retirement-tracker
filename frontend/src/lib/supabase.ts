import { AuthClient } from "@supabase/auth-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error("Missing Supabase environment variables");
}

const projectRef = new URL(supabaseUrl).hostname.split(".")[0];

const auth = new AuthClient({
  url: `${supabaseUrl.replace(/\/+$/, "")}/auth/v1`,
  headers: {
    apikey: supabaseKey,
    Authorization: `Bearer ${supabaseKey}`,
  },
  storageKey: `sb-${projectRef}-auth-token`,
  autoRefreshToken: true,
  persistSession: true,
  detectSessionInUrl: true,
});

export const supabase = { auth };
