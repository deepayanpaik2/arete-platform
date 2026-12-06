import { createClient } from '@supabase/supabase-js';
import { isSupabaseConfigured } from '@/lib/env';

/**
 * Cookie-free Supabase client for public read-only catalog queries (safe inside 'use cache').
 */
export function createSupabasePublicClient() {
  if (!isSupabaseConfigured()) return null;
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}
