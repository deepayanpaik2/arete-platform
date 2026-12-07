import { route, ok, noContent, idParam, commentPatch, notFound } from "@/lib/api";
export const PATCH = route({ access: "user", params: idParam, body: commentPatch }, async ({ db, user, params, body }) => {
  const { data, error } = await db.from("comments").update({ body: body.body }).eq("id", params.id).eq("author_id", user!.id).select("id, body, updated_at").maybeSingle();
  if (error) throw error;
  if (!data) throw notFound("Comment not found, or it is not yours to edit.");
  return ok(data);
});
export const DELETE = route({ access: "user", params: idParam }, async ({ db, user, params }) => {
  const { error } = await db.from("comments").delete().eq("id", params.id).eq("author_id", user!.id);
  if (error) throw error;
  return noContent();
});
