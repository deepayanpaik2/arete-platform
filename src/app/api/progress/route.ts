import { route, ok, progressPut, pageQuery, rangeFor, finishPage } from "@/lib/api";
export const GET = route({ access: "user", query: pageQuery }, async ({ db, user, query }) => {
  const { from, to } = rangeFor(query);
  const { data, error } = await db.from("user_learning_progress").select("lesson_id, status, progress_pct, last_viewed_at, lesson:lessons(id, slug, title)")
    .eq("user_id", user!.id).order("last_viewed_at", { ascending: false }).range(from, to);
  if (error) throw error;
  const { items, meta } = finishPage(data, query);
  return ok(items, meta);
});
export const PUT = route({ access: "user", body: progressPut }, async ({ db, user, body }) => {
  const { data: existing } = await db.from("user_learning_progress").select("status").eq("user_id", user!.id).eq("lesson_id", body.lessonId).maybeSingle();
  if (existing?.status === "completed" && body.status !== "completed") return ok({ ...existing, unchanged: true }); // never downgrade
  const { data, error } = await db.from("user_learning_progress").upsert({
    user_id: user!.id, lesson_id: body.lessonId, status: body.status, progress_pct: body.progressPct, last_viewed_at: new Date().toISOString(),
  }, { onConflict: "user_id,lesson_id" }).select().single();
  if (error) throw error;
  return ok(data);
});
