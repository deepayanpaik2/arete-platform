import { route, ok, z, pageQuery, rangeFor, finishPage } from "@/lib/api";
export const GET = route({
  query: pageQuery.extend({ jurisdiction: z.string().max(100).optional(), temporal: z.enum(["current", "historical"]).optional() }),
  cache: "public, s-maxage=120, stale-while-revalidate=600",
}, async ({ db, query }) => {
  const { from, to } = rangeFor(query);
  let q = db.from("current_affairs_items").select("id, title, summary, jurisdiction, published_on, last_verified_on, temporal_status, sources");
  if (query.jurisdiction) q = q.eq("jurisdiction", query.jurisdiction);
  if (query.temporal) q = q.eq("temporal_status", query.temporal);
  const { data, error } = await q.order("published_on", { ascending: false }).range(from, to);
  if (error) throw error;
  const { items, meta } = finishPage(data, query);
  return ok(items, meta);
});
