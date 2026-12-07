import { route, ok } from "@/lib/api";
export const GET = route({ cache: "public, s-maxage=300, stale-while-revalidate=900" }, async ({ db }) => {
  const { data, error } = await db.from("categories").select("id, code, slug, name, description, icon, position, subjects(count)").order("position");
  if (error) throw error;
  return ok(data.map((c) => ({ ...c, subject_count: (c.subjects as { count: number }[])?.[0]?.count ?? 0, subjects: undefined })));
});
