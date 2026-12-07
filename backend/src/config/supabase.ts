import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from './env.js';

/**
 * Privileged client. Bypasses Row Level Security — only use it after the
 * request has passed requireAuth/requireAdmin, or for server-owned tasks such
 * as awarding achievements.
 */
export const adminDb: SupabaseClient = createClient(
  env.SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
);

/**
 * Client bound to the caller's JWT. Every query it makes is subject to the
 * Row Level Security policies, so a student literally cannot read another
 * student's rows even if a route forgets a check.
 */
export function userDb(accessToken: string): SupabaseClient {
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/** Anonymous client used only for signInWithPassword on the server. */
export function anonDb(): SupabaseClient {
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
