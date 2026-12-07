import { route, ok, noContent, idParam } from "@/lib/api";
export const PUT = route({ access: "user", params: idParam }, async ({ db, user, params }) => {
  const { error } = await db.from("question_followers").upsert({ question_id: params.id, user_id: user!.id }, { onConflict: "question_id,user_id", ignoreDuplicates: true });
  if (error) throw error;
  return ok({ following: true });
});
export const DELETE = route({ access: "user", params: idParam }, async ({ db, user, params }) => {
  const { error } = await db.from("question_followers").delete().eq("question_id", params.id).eq("user_id", user!.id);
  if (error) throw error;
  return noContent();
});
