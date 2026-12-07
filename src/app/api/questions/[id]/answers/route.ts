import { route, created, idParam, answerCreate } from "@/lib/api";
export const POST = route({ access: "user", params: idParam, body: answerCreate }, async ({ db, params, body }) => {
  const { data, error } = await db.from("answers").insert({ question_id: params.id, body: body.body }).select("id, body, score, created_at").single();
  if (error) throw error;
  return created(data);
});
