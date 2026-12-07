import { route, ok, searchQuery, LIMITS } from "@/lib/api";
export const GET = route({ query: searchQuery, limit: LIMITS.search, cache: "public, s-maxage=30, stale-while-revalidate=120" }, async ({ db, query }) => {
  const { data, error } = await db.rpc("search_all", { q: query.q, types: query.types ?? null, lim: query.pageSize + 1, off: (query.page - 1) * query.pageSize });
  if (error) throw error;
  const rows = (data ?? []) as unknown[];
  return ok(rows.slice(0, query.pageSize), { page: query.page, pageSize: query.pageSize, hasMore: rows.length > query.pageSize });
});
