import { route, ok, noContent, z, uuid, pageQuery, rangeFor, finishPage } from "@/lib/api";
export const GET = route({ access: "user", query: pageQuery }, async ({ db, user, query }) => {
  const { from, to } = rangeFor(query);
  const { data, error } = await db.from("post_bookmarks").select("created_at, post:posts(id, title, score, comment_count, community:communities(slug, name))").eq("user_id", user!.id).order("created_at", { ascending: false }).range(from, to);
  if (error) throw error;
  const { items, meta } = finishPage(data, query);
  return ok(items, meta);
});
export const PUT = route({ access: "user", body: z.object({ postId: uuid }) }, async ({ db, user, body }) => {
  const { error } = await db.from("post_bookmarks").upsert({ user_id: user!.id, post_id: body.postId }, { onConflict: "user_id,post_id", ignoreDuplicates: true });
  if (error) throw error;
  return ok({ bookmarked: true });
});
export const DELETE = route({ access: "user", query: z.object({ postId: uuid }) }, async ({ db, user, query }) => {
  const { error } = await db.from("post_bookmarks").delete().eq("user_id", user!.id).eq("post_id", query.postId);
  if (error) throw error;
  return noContent();
});
