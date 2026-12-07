import { route, ok, z, LIMITS } from "@/lib/api";
export const GET = route({ query: z.object({ q: z.string().trim().min(1).max(60) }), limit: LIMITS.search, cache: "public, s-maxage=60" }, async ({ db, query }) => {
  const { data, error } = await db.rpc("search_suggest", { prefix: query.q, lim: 8 });
  if (error) throw error;
  return ok(data);
});
