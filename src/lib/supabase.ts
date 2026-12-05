import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase env-var guard for the Friend Body-Double rooms.
 *
 * Returns false (never throws) when `NEXT_PUBLIC_SUPABASE_URL` or
 * `NEXT_PUBLIC_SUPABASE_ANON_KEY` is missing — so SSR, the production
 * build, and tests all run cleanly without any Supabase project.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim(),
  );
}

let cachedClient: SupabaseClient | null = null;

/**
 * Lazily created, cached Supabase browser client — or `null` when the env
 * vars are missing. Callers must treat `null` as "rooms unavailable" and
 * degrade calmly instead of crashing.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (cachedClient) return cachedClient;
  try {
    cachedClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(),
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim(),
    );
  } catch {
    // A malformed env value must never take the whole app down.
    return null;
  }
  return cachedClient;
}
