import { route, ok, z, slug, notFound } from "@/lib/api";
export const GET = route({ params: z.object({ slug }), cache: "public, s-maxage=120, stale-while-revalidate=600" }, async ({ db, params }) => {
  const { data, error } = await db.from("learning_paths").select("id, slug, title, description, difficulty, items:learning_path_topics(position, topic:topics(id, slug, title, summary, difficulty))").eq("slug", params.slug).maybeSingle();
  if (error) throw error;
  if (!data) throw notFound();
  (data.items as { position: number }[]).sort((a, b) => a.position - b.position);
  return ok(data);
});
