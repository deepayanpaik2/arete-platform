import { route, ok, z, LIMITS, ApiError, audit } from "@/lib/api";
import { createAdminDb } from "@/lib/supabase/admin";

/** Permanently deletes the account. Personal data cascades; public posts stay with the author blanked. */
export const DELETE = route(
  { access: "user", limit: LIMITS.strict, body: z.object({ confirmUsername: z.string().min(3).max(30) }) },
  async ({ db, user, body }) => {
    const { data: p, error } = await db.from("profiles").select("username").eq("id", user!.id).single();
    if (error) throw error;
    if (String(p.username).toLowerCase() !== body.confirmUsername.toLowerCase())
      throw new ApiError(400, "confirmation_mismatch", "Type your username exactly to confirm deletion.");
    await audit(user!.id, "account.delete", "profile", user!.id);
    const { error: delErr } = await createAdminDb().auth.admin.deleteUser(user!.id);
    if (delErr) throw delErr;
    await db.auth.signOut({ scope: "local" }).catch(() => undefined);
    return ok({ deleted: true });
  });
