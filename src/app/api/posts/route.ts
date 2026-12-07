import { route, ok, created, z, slug, pageQuery, rangeFor, finishPage, postCreate, attachAuthors, withMyVotes, notFound } from "@/lib/api";

export const GET = route({
  query: pageQuery.extend({ community: slug.optional(), sort: z.enum(["new", "top"]).default("new"), author: z.string().uuid().optional() }),
}, async ({ db, user, query }) => {
  const { from, to } = rangeFor(query);
  let q = db.from("posts").select("id, kind, title, body, url, score, comment_count, is_locked, status, created_at, author_id, community:communities!inner(slug, name)");
  if (query.community) q = q.eq("community.slug", query.community);
  if (query.author) q = q.eq("author_id", query.author);
  q = query.sort === "top" ? q.order("score", { ascending: false }).order("created_at", { ascending: false }) : q.order("created_at", { ascending: false });
  const { data, error } = await q.range(from, to);
  if (error) throw error;
  const { items, meta } = finishPage(data, query);
  const withAuthors = await attachAuthors(db, items as unknown as Record<string, unknown>[]);
  return ok(await withMyVotes(db, user?.id, "post_votes", "post_id", withAuthors as unknown as { id: string }[]), meta);
});

export const POST = route({ access: "user", body: postCreate }, async ({ db, body }) => {
  const { data: c } = await db.from("communities").select("id").eq("slug", body.communitySlug).maybeSingle();
  if (!c) throw notFound("Community not found.");
  const { data, error } = await db.from("posts").insert({ community_id: c.id, kind: body.kind, title: body.title, body: body.body ?? null, url: body.kind === "link" ? body.url : null }).select("id, title, kind, created_at").single();
  if (error) throw error; // 42501 when the user has not joined the community
  return created(data);
});
