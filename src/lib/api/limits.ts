import "server-only";
import { createAdminDb } from "@/lib/supabase/admin";
import { log } from "@/lib/logger";

export interface Limit { name: string; max: number; windowSeconds: number; failClosed?: boolean }
export const LIMITS = {
  read:   { name: "read",   max: 120, windowSeconds: 60 },
  write:  { name: "write",  max: 30,  windowSeconds: 60 },
  search: { name: "search", max: 40,  windowSeconds: 60 },
  events: { name: "events", max: 60,  windowSeconds: 60 },
  admin:  { name: "admin",  max: 120, windowSeconds: 60 },
  auth:   { name: "auth",   max: 10,  windowSeconds: 60,   failClosed: true },
  strict: { name: "strict", max: 3,   windowSeconds: 3600, failClosed: true },
} satisfies Record<string, Limit>;

/** Postgres-backed counter (check_rate_limit RPC, service role only). Returns true when allowed. */
export async function allow(limit: Limit, subject: string): Promise<boolean> {
  try {
    const { data, error } = await createAdminDb().rpc("check_rate_limit", {
      p_key: `${limit.name}:${subject}`, p_max: limit.max, p_window_seconds: limit.windowSeconds,
    });
    if (error) throw error;
    return data === true;
  } catch (e) {
    log("error", "rate limiter unavailable", { limit: limit.name, error: String((e as Error).message) });
    return !limit.failClosed;
  }
}
