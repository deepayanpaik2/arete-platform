import { route, ok, idParam, notFound } from "@/lib/api";
export const GET = route({ params: idParam, cache: "public, s-maxage=120, stale-while-revalidate=600" }, async ({ db, params }) => {
  const { data: topic } = await db.from("topics")
    .select("id, slug, title, summary, difficulty, subject:subjects(id, slug, name, category:categories(id, slug, name))").eq("id", params.id).maybeSingle();
  if (!topic) throw notFound();
  const [lessons, media, related] = await Promise.all([
    db.from("lessons").select("id, slug, title, summary, difficulty, reading_minutes, last_verified_on").eq("topic_id", params.id).order("difficulty"),
    db.from("topic_media").select("id, kind, title, url, creator, note").eq("topic_id", params.id).order("position"),
    db.from("related_topics").select("topic:topics!related_topics_related_topic_id_fkey(id, slug, title)").eq("topic_id", params.id),
  ]);
  return ok({ topic, lessons: lessons.data ?? [], media: media.data ?? [], related: (related.data ?? []).map((r) => r.topic) });
});
