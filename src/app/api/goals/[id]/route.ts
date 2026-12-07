import { route, ok, noContent, idParam, goalPatch, notFound } from "@/lib/api";
export const PATCH = route({ access: "user", params: idParam, body: goalPatch }, async ({ db, user, params, body }) => {
  const patch: Record<string, unknown> = {};
  if (body.title !== undefined) patch.title = body.title;
  if (body.targetCount !== undefined) patch.target_count = body.targetCount;
  if (body.dueOn !== undefined) patch.due_on = body.dueOn;
  if (body.completed !== undefined) patch.completed_at = body.completed ? new Date().toISOString() : null;
  const { data, error } = await db.from("learning_goals").update(patch).eq("id", params.id).eq("user_id", user!.id).select().maybeSingle();
  if (error) throw error;
  if (!data) throw notFound();
  return ok(data);
});
export const DELETE = route({ access: "user", params: idParam }, async ({ db, user, params }) => {
  const { error } = await db.from("learning_goals").delete().eq("id", params.id).eq("user_id", user!.id);
  if (error) throw error;
  return noContent();
});
