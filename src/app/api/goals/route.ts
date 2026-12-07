import { route, ok, created, goalBody } from "@/lib/api";
export const GET = route({ access: "user" }, async ({ db, user }) => {
  const { data, error } = await db.from("learning_goals").select("*").eq("user_id", user!.id).order("created_at", { ascending: false }).limit(50);
  if (error) throw error;
  return ok(data);
});
export const POST = route({ access: "user", body: goalBody }, async ({ db, user, body }) => {
  const { data, error } = await db.from("learning_goals").insert({ user_id: user!.id, title: body.title, target_type: body.targetType, target_count: body.targetCount, due_on: body.dueOn ?? null }).select().single();
  if (error) throw error;
  return created(data);
});
