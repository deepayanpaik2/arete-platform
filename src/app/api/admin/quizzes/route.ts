import { route, created, quizCreate } from "@/lib/api";
export const POST = route({ access: "editor", body: quizCreate }, async ({ db, body }) => {
  const { data, error } = await db.rpc("create_quiz", {
    p_lesson: body.lessonId, p_title: body.title, p_pass_mark: body.passMark,
    p_questions: body.questions.map((q) => ({ prompt: q.prompt, explanation: q.explanation ?? null, options: q.options })),
  });
  if (error) throw error;
  return created({ id: data, status: "draft" }); // publish with PATCH /api/admin/content/quiz/<id> {"status":"published"}
});
