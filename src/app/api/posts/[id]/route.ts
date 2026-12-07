import { route, ok, noContent, idParam, postPatch, attachAuthors, withMyVotes, notFound } from "@/lib/api";
export const GET = route({ params: idParam }, async ({ db, user, params }) => {
  const { data, error } = await db.from("posts").select("id, kind, title, body, url, score, comment_count, is_locked, status, created_at, updated_at, author_id, community:communities(slug, name)").eq("id", params.id).maybeSingle();
  if (error) throw error;
  if (!data) throw notFound();
  const [withAuthor] = await attachAuthors(db, [data as unknown as Record<string, unknown>]);
  const [withVote] = await withMyVotes(db, user?.id, "post_votes", "post_id", [withAuthor as unknown as { id: string }]);
  let bookmarked = false;
  if (user) { const b = await db.from("post_bookmarks").select("post_id").eq("user_id", user.id).eq("post_id", params.id).maybeSingle(); bookmarked = !!b.data; }
  return ok({ ...withVote, bookmarked });
});
export const PATCH = route({ access: "user", params: idParam, body: postPatch }, async ({ db, user, params, body }) => {
  const { data, error } = await db.from("posts").update(body).eq("id", params.id).eq("author_id", user!.id).select("id, title, body, url, updated_at").maybeSingle();
  if (error) throw error;
  if (!data) throw notFound("Post not found, or it is not yours to edit.");
  return ok(data);
});
export const DELETE = route({ access: "user", params: idParam }, async ({ db, user, params }) => {
  const { error } = await db.from("posts").delete().eq("id", params.id).eq("author_id", user!.id);
  if (error) throw error;
  return noContent();
});
