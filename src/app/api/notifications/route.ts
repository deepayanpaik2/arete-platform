import { route, ok, z, pageQuery, rangeFor, finishPage, notificationsPatch } from "@/lib/api";
export const GET = route({ access: "user", query: pageQuery.extend({ unread: z.enum(["1", "0"]).optional() }) }, async ({ db, user, query }) => {
  const { from, to } = rangeFor(query);
  let q = db.from("notifications").select("id, type, actor_id, entity_type, entity_id, data, read_at, created_at").eq("user_id", user!.id);
  if (query.unread === "1") q = q.is("read_at", null);
  const [list, unread] = await Promise.all([
    q.order("created_at", { ascending: false }).range(from, to),
    db.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user!.id).is("read_at", null),
  ]);
  if (list.error) throw list.error;
  const { items, meta } = finishPage(list.data, query);
  return ok(items, { ...meta, unreadCount: unread.count ?? 0 });
});
export const PATCH = route({ access: "user", body: notificationsPatch }, async ({ db, user, body }) => {
  let q = db.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user!.id).is("read_at", null);
  if (!body.all) q = q.in("id", body.ids!);
  const { data, error } = await q.select("id");
  if (error) throw error;
  return ok({ updated: data?.length ?? 0 });
});
