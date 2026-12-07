import { route, ok, noContent, z, slug, notFound } from "@/lib/api";
const params = z.object({ slug });
async function communityId(db: import("@supabase/supabase-js").SupabaseClient, s: string) {
  const { data } = await db.from("communities").select("id").eq("slug", s).maybeSingle();
  if (!data) throw notFound("Community not found.");
  return data.id as string;
}
export const POST = route({ access: "user", params }, async ({ db, user, params }) => {
  const id = await communityId(db, params.slug);
  const { error } = await db.from("community_members").upsert({ community_id: id, user_id: user!.id, role: "member" }, { onConflict: "community_id,user_id", ignoreDuplicates: true });
  if (error) throw error;
  return ok({ joined: true });
});
export const DELETE = route({ access: "user", params }, async ({ db, user, params }) => {
  const id = await communityId(db, params.slug);
  const { error } = await db.from("community_members").delete().eq("community_id", id).eq("user_id", user!.id);
  if (error) throw error;
  return noContent();
});
