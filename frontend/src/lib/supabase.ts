import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(url && anonKey && !url.includes('your-project-ref'));

/**
 * Browser-side Supabase client. It only uses the public anon key and is used
 * for sign-up, sign-in session storage, email confirmation links and password
 * reset links.
 * All data access goes through the Express API so RLS + server checks apply.
 */
export const supabase = createClient(
  url && !url.includes('your-project-ref') ? url : 'https://placeholder.supabase.co',
  anonKey && !anonKey.includes('your-anon') ? anonKey : 'public-anon-key-placeholder',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
);
