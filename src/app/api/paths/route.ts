import { route, ok } from "@/lib/api";
export const GET = route({ cache: "public, s-maxage=300, stale-while-revalidate=900" }, async ({ db }) => {
  const { data, error } = await db.from("learning_paths").select("id, slug, title, description, difficulty, learning_path_topics(count)").order("title");
  if (error) throw error;
  return ok(data);
});
