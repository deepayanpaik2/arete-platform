import { route, ok, voteBody, notFound } from "@/lib/api";
const MAP = {
  post: { votes: "post_votes", col: "post_id", target: "posts" },
  comment: { votes: "comment_votes", col: "comment_id", target: "comments" },
  answer: { votes: "answer_votes", col: "answer_id", target: "answers" },
} as const;
/** value 1 / -1 sets a vote (changing replaces it), 0 removes it. Score is maintained by database triggers. */
export const PUT = route({ access: "user", body: voteBody }, async ({ db, user, body }) => {
  const m = MAP[body.target];
  if (body.value === 0) {
    const { error } = await db.from(m.votes).delete().eq(m.col, body.id).eq("user_id", user!.id);
    if (error) throw error;
  } else {
    const { error } = await db.from(m.votes).upsert({ [m.col]: body.id, user_id: user!.id, value: body.value }, { onConflict: `${m.col},user_id` });
    if (error) throw error;
  }
  const { data } = await db.from(m.target).select("score").eq("id", body.id).maybeSingle();
  if (!data) throw notFound();
  return ok({ score: data.score, myVote: body.value });
});
