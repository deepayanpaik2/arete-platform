import { createClient } from '@supabase/supabase-js';
import { isServiceRoleConfigured } from '@/lib/env';

/**
 * Server-only Supabase client with Service Role privileges.
 * NEVER import this file into Client Components.
 */
export function createSupabaseAdminClient() {
  if (!isServiceRoleConfigured()) return null;
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}
