import { route, ok, profilePatch } from "@/lib/api";
export const GET = route({ access: "user" }, async ({ db, user }) => {
  const id = user!.id;
  const [p, pref, set, roles] = await Promise.all([
    db.from("profiles").select("*").eq("id", id).single(),
    db.from("user_preferences").select("*").eq("user_id", id).single(),
    db.from("user_settings").select("*").eq("user_id", id).single(),
    db.from("user_roles").select("role").eq("user_id", id),
  ]);
  if (p.error) throw p.error;
  // roles are for showing/hiding UI only; the server and database re-check on every privileged call
  return ok({ profile: p.data, preferences: pref.data, settings: set.data, roles: (roles.data ?? []).map((r) => r.role) });
});
export const PATCH = route({ access: "user", body: profilePatch }, async ({ db, user, body }) => {
  const { data, error } = await db.from("profiles").update(body).eq("id", user!.id).select().single();
  if (error) throw error;
  return ok(data);
});
