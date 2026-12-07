import { route, ok, z, slug, notFound, pageQuery, rangeFor, finishPage } from "@/lib/api";
export const GET = route({ query: pageQuery.extend({ subject: slug }), cache: "public, s-maxage=300, stale-while-revalidate=900" }, async ({ db, query }) => {
  const { data: sub } = await db.from("subjects").select("id, slug, name, category:categories(slug, name)").eq("slug", query.subject).maybeSingle();
  if (!sub) throw notFound("Subject not found.");
  const { from, to } = rangeFor(query);
  const { data, error } = await db.from("topics").select("id, slug, title, summary, difficulty, position").eq("subject_id", sub.id).order("position").range(from, to);
  if (error) throw error;
  const { items, meta } = finishPage(data, query);
  return ok({ subject: sub, topics: items }, meta);
});
