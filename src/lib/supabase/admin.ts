import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv, serverEnv } from "@/lib/env";

/**
 * Service-role client: BYPASSES RLS. Use only for: rate limiting, audit logging, account deletion,
 * cron jobs. Never pass user input into it without validation, and never import it from client code.
 */
export function createAdminDb() {
  return createClient(publicEnv().NEXT_PUBLIC_SUPABASE_URL, serverEnv().SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
