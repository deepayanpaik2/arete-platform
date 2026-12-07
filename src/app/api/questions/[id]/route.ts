import { route, ok, idParam, attachAuthors, withMyVotes, notFound } from "@/lib/api";
export const GET = route({ params: idParam }, async ({ db, user, params }) => {
  const { data: q, error } = await db.from("questions").select("id, title, body, accepted_answer_id, status, created_at, author_id").eq("id", params.id).maybeSingle();
  if (error) throw error;
  if (!q) throw notFound();
  const { data: ans, error: e2 } = await db.from("answers").select("id, body, score, status, created_at, author_id").eq("question_id", params.id).order("score", { ascending: false }).limit(100);
  if (e2) throw e2;
  const [question] = await attachAuthors(db, [q as unknown as Record<string, unknown>]);
  const answers = await withMyVotes(db, user?.id, "answer_votes", "answer_id", (await attachAuthors(db, (ans ?? []) as unknown as Record<string, unknown>[])) as unknown as { id: string }[]);
  let following = false;
  if (user) { const f = await db.from("question_followers").select("question_id").eq("question_id", params.id).eq("user_id", user.id).maybeSingle(); following = !!f.data; }
  return ok({ question, answers, following });
});
