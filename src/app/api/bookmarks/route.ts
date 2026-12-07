import { route, ok, noContent, bookmarkBody, z, uuid, pageQuery, rangeFor, finishPage } from "@/lib/api";
export const GET = route({ access: "user", query: pageQuery }, async ({ db, user, query }) => {
  const { from, to } = rangeFor(query);
  const { data, error } = await db.from("lesson_bookmarks").select("lesson_id, note, created_at, lesson:lessons(id, slug, title, summary)")
    .eq("user_id", user!.id).order("created_at", { ascending: false }).range(from, to);
  if (error) throw error;
  const { items, meta } = finishPage(data, query);
  return ok(items, meta);
});
export const PUT = route({ access: "user", body: bookmarkBody }, async ({ db, user, body }) => {
  const { data, error } = await db.from("lesson_bookmarks").upsert({ user_id: user!.id, lesson_id: body.lessonId, note: body.note ?? null }, { onConflict: "user_id,lesson_id" }).select().single();
  if (error) throw error;
  return ok(data);
});
export const DELETE = route({ access: "user", query: z.object({ lessonId: uuid }) }, async ({ db, user, query }) => {
  const { error } = await db.from("lesson_bookmarks").delete().eq("user_id", user!.id).eq("lesson_id", query.lessonId);
  if (error) throw error;
  return noContent();
});
