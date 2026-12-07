import { route, ok, created, idParam, commentCreate, attachAuthors, withMyVotes } from "@/lib/api";
export const GET = route({ params: idParam }, async ({ db, user, params }) => {
  const { data, error } = await db.from("comments").select("id, parent_id, depth, body, score, status, created_at, updated_at, author_id").eq("post_id", params.id).order("created_at").limit(500);
  if (error) throw error;
  const a = await attachAuthors(db, (data ?? []) as unknown as Record<string, unknown>[]);
  return ok(await withMyVotes(db, user?.id, "comment_votes", "comment_id", a as unknown as { id: string }[])); // flat list; the client builds the tree
});
export const POST = route({ access: "user", params: idParam, body: commentCreate }, async ({ db, params, body }) => {
  const { data, error } = await db.from("comments").insert({ ...(body.id ? { id: body.id } : {}), post_id: params.id, parent_id: body.parentId ?? null, body: body.body })
    .select("id, parent_id, depth, body, score, created_at, author_id").single();
  if (error) throw error;
  return created(data);
});
