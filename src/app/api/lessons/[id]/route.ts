import { route, ok, idParam, notFound } from "@/lib/api";
export const GET = route({ params: idParam, cache: "public, s-maxage=60, stale-while-revalidate=300" }, async ({ db, params }) => {
  const { data, error } = await db.from("lessons").select(`
      id, slug, title, summary, difficulty, body, reading_minutes, jurisdiction, is_time_sensitive, original_published_on,
      last_verified_on, review_status, ai_assisted, version, published_at, updated_at,
      topic:topics(id, slug, title, subject:subjects(id, slug, name, category:categories(id, slug, name))),
      references:lesson_references(id, citation, url, source_type, accessed_on, position),
      resources:lesson_resources(id, kind, title, url, creator, position),
      quizzes(id, title, pass_mark, status)`).eq("id", params.id).maybeSingle();
  if (error) throw error;
  if (!data) throw notFound("Lesson not found or not published yet.");
  return ok(data);
});
