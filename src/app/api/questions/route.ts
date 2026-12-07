import { route, ok, created, z, slug, pageQuery, rangeFor, finishPage, questionCreate, attachAuthors, notFound } from "@/lib/api";
export const GET = route({ query: pageQuery.extend({ sort: z.enum(["new", "unanswered"]).default("new") }) }, async ({ db, query }) => {
  const { from, to } = rangeFor(query);
  let q = db.from("questions").select("id, title, body, accepted_answer_id, created_at, author_id, answers(count)");
  if (query.sort === "unanswered") q = q.is("accepted_answer_id", null);
  const { data, error } = await q.order("created_at", { ascending: false }).range(from, to);
  if (error) throw error;
  const { items, meta } = finishPage(data, query);
  return ok(await attachAuthors(db, items as unknown as Record<string, unknown>[]), meta);
});
export const POST = route({ access: "user", body: questionCreate }, async ({ db, body }) => {
  let communityId: string | null = null;
  if (body.communitySlug) {
    const { data: c } = await db.from("communities").select("id").eq("slug", body.communitySlug).maybeSingle();
    if (!c) throw notFound("Community not found."); communityId = c.id;
  }
  const { data, error } = await db.from("questions").insert({ title: body.title, body: body.body ?? null, community_id: communityId }).select("id, title, created_at").single();
  if (error) throw error;
  return created(data);
});
