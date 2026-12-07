import { route, ok, z, pageQuery, rangeFor, finishPage, moderateBody, reportHandle, ApiError } from "@/lib/api";

// access "user": community moderators are scoped by the database (is_community_mod), admins see everything.
export const GET = route({ access: "user", query: pageQuery.extend({ status: z.enum(["open", "reviewing", "actioned", "dismissed"]).default("open") }) }, async ({ db, query }) => {
  const { from, to } = rangeFor(query);
  const [posts, other] = await Promise.all([
    db.from("post_reports").select("id, post_id, reason, details, status, created_at, post:posts(id, title, community:communities(slug, name))").eq("status", query.status).order("created_at").range(from, to),
    db.from("content_reports").select("id, target_type, target_id, reason, details, status, created_at").eq("status", query.status).order("created_at").range(from, to),
  ]);
  if (posts.error) throw posts.error; if (other.error) throw other.error;
  const a = finishPage(posts.data, query), b = finishPage(other.data, query);
  return ok({ postReports: a.items, contentReports: b.items }, { page: query.page, pageSize: query.pageSize, hasMore: a.meta.hasMore || b.meta.hasMore });
});

export const POST = route({ access: "user", body: moderateBody }, async ({ db, body }) => {
  const { error } = await db.rpc("moderate_content", { p_type: body.type, p_id: body.id, p_state: body.state, p_reason: body.reason });
  if (error) throw error; // 'not allowed' => 403
  return ok({ type: body.type, id: body.id, state: body.state });
});

export const PATCH = route({ access: "user", body: reportHandle }, async ({ db, user, body }) => {
  const { data, error } = await db.from(body.kind === "post" ? "post_reports" : "content_reports")
    .update({ status: body.status, handled_by: user!.id, handled_at: new Date().toISOString() }).eq("id", body.id).select("id, status").maybeSingle();
  if (error) throw error;
  if (!data) throw new ApiError(404, "not_found", "Report not found, or you can't handle it.");
  return ok(data);
});
