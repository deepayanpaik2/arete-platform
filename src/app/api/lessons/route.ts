import { route, ok, z, uuid, difficulty, pageQuery, rangeFor, finishPage } from "@/lib/api";
export const GET = route({ query: pageQuery.extend({ topicId: uuid, difficulty: difficulty.optional() }), cache: "public, s-maxage=300, stale-while-revalidate=900" }, async ({ db, query }) => {
  const { from, to } = rangeFor(query);
  let q = db.from("lessons").select("id, slug, title, summary, difficulty, reading_minutes, is_time_sensitive, last_verified_on, published_at").eq("topic_id", query.topicId);
  if (query.difficulty) q = q.eq("difficulty", query.difficulty);
  const { data, error } = await q.order("published_at", { ascending: false }).range(from, to);
  if (error) throw error;
  const { items, meta } = finishPage(data, query);
  return ok(items, meta);
});
