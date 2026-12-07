import "server-only";
import { createAdminDb } from "@/lib/supabase/admin";
import { log } from "@/lib/logger";

/** Append-only audit record (service role; clients cannot write audit_logs). Never throws. */
export async function audit(actorId: string, action: string, entity: string, entityId: string | null, metadata: Record<string, unknown> = {}) {
  try {
    const { error } = await createAdminDb().from("audit_logs").insert({ actor_id: actorId, action, entity, entity_id: entityId, metadata });
    if (error) throw error;
  } catch (e) {
    log("error", "audit write failed", { action, entity, error: String((e as Error).message) });
  }
}
