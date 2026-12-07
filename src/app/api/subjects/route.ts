import { route, ok, z, slug, notFound } from "@/lib/api";
export const GET = route({ query: z.object({ category: slug }), cache: "public, s-maxage=300, stale-while-revalidate=900" }, async ({ db, query }) => {
  const { data: cat } = await db.from("categories").select("id, slug, name").eq("slug", query.category).maybeSingle();
  if (!cat) throw notFound("Category not found.");
  const [own, listed] = await Promise.all([
    db.from("subjects").select("id, slug, name, description, position").eq("category_id", cat.id).order("position"),
    db.from("subject_categories").select("subject:subjects(id, slug, name, description, position)").eq("category_id", cat.id),
  ]);
  if (own.error) throw own.error; if (listed.error) throw listed.error;
  const extra = (listed.data ?? []).map((r) => r.subject as unknown as { id: string }).filter(Boolean).map((s) => ({ ...s, cross_listed: true }));
  return ok({ category: cat, subjects: [...own.data, ...extra] });
});
