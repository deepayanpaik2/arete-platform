import { route, ok } from "@/lib/api";
export const GET = route({ cache: "public, s-maxage=120, stale-while-revalidate=600" }, async ({ db, user }) => {
  const { data, error } = await db.from("communities").select("id, slug, name, description, is_official, community_members(count)").order("name");
  if (error) throw error;
  let mine = new Set<string>();
  if (user) {
    const m = await db.from("community_members").select("community_id").eq("user_id", user.id);
    mine = new Set((m.data ?? []).map((r) => r.community_id as string));
  }
  return ok(data.map((c) => ({ id: c.id, slug: c.slug, name: c.name, description: c.description, is_official: c.is_official,
    members: (c.community_members as { count: number }[])?.[0]?.count ?? 0, joined: mine.has(c.id as string) })));
});
