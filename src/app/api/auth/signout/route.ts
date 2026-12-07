import { route, ok, z, LIMITS } from "@/lib/api";
/** scope: local = this device, global = every device, others = all except this one. */
export const POST = route(
  { access: "user", limit: LIMITS.auth, body: z.object({ scope: z.enum(["local", "global", "others"]).default("local") }) },
  async ({ db, body }) => {
    const { error } = await db.auth.signOut({ scope: body.scope });
    if (error) throw error;
    return ok({ signedOut: true, scope: body.scope });
  });
