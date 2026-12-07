import { route, ok, idParam, quizAttempt, LIMITS } from "@/lib/api";
/** Grading happens inside Postgres (submit_quiz_attempt): answers are never sent to the browser. */
export const POST = route({ access: "user", params: idParam, body: quizAttempt, limit: LIMITS.write }, async ({ db, params, body }) => {
  const { data, error } = await db.rpc("submit_quiz_attempt", { p_quiz: params.id, p_answers: body.answers });
  if (error) throw error;
  return ok(data);
});
