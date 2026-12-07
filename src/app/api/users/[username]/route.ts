import { route, ok, z, notFound } from "@/lib/api";
export const GET = route(
  { params: z.object({ username: z.string().regex(/^[a-z0-9_]{3,30}$/) }), cache: "public, s-maxage=60, stale-while-revalidate=300" },
  async ({ db, params }) => {
    // RLS decides what the viewer may see (public / members-only / private profiles)
    const { data } = await db.from("profiles").select("id, username, display_name, bio, avatar_url, visibility, created_at").eq("username", params.username).maybeSingle();
    if (!data) throw notFound("Profile not found or private.");
    const [posts, answers] = await Promise.all([
      db.from("posts").select("id", { count: "exact", head: true }).eq("author_id", data.id),
      db.from("answers").select("id", { count: "exact", head: true }).eq("author_id", data.id),
    ]);
    return ok({ ...data, stats: { posts: posts.count ?? 0, answers: answers.count ?? 0 } });
  });
