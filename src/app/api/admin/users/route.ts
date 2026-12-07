import { route, ok, z, pageQuery, rangeFor, finishPage, roleBody, audit, ApiError } from "@/lib/api";

export const GET = route({ access: "admin", query: pageQuery.extend({ q: z.string().max(30).optional() }) }, async ({ db, query }) => {
  const { from, to } = rangeFor(query);
  let q = db.from("profiles").select("id, username, display_name, plan, visibility, created_at");
  const term = query.q?.toLowerCase().replace(/[^a-z0-9_]/g, "");
  if (term) q = q.ilike("username", `%${term}%`);
  const { data, error } = await q.order("created_at", { ascending: false }).range(from, to);
  if (error) throw error;
  const { items, meta } = finishPage(data, query);
  const { data: roles } = await db.from("user_roles").select("user_id, role").in("user_id", items.map((p) => p.id));
  return ok(items.map((p) => ({ ...p, roles: (roles ?? []).filter((r) => r.user_id === p.id).map((r) => r.role) })), meta);
});

export const PATCH = route({ access: "admin", body: roleBody }, async ({ db, user, body }) => {
  if (body.action === "grant") {
    const { error } = await db.from("user_roles").upsert({ user_id: body.userId, role: body.role, granted_by: user!.id }, { onConflict: "user_id,role", ignoreDuplicates: true });
    if (error) throw error;
  } else {
    if (body.role === "admin") {
      const { count } = await db.from("user_roles").select("id", { count: "exact", head: true }).eq("role", "admin");
      if ((count ?? 0) <= 1) throw new ApiError(409, "last_admin", "You can't remove the last administrator.");
    }
    const { error } = await db.from("user_roles").delete().eq("user_id", body.userId).eq("role", body.role);
    if (error) throw error;
  }
  await audit(user!.id, `role.${body.action}`, "user_roles", body.userId, { role: body.role });
  return ok({ userId: body.userId, role: body.role, action: body.action });
});
