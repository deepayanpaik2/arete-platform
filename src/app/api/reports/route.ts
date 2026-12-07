import { route, created, reportBody, LIMITS } from "@/lib/api";
export const POST = route({ access: "user", body: reportBody, limit: { ...LIMITS.write, name: "report", max: 10, windowSeconds: 3600 } }, async ({ db, user, body }) => {
  const base = { reporter_id: user!.id, reason: body.reason, details: body.details ?? null };
  const { error } = body.target === "post"
    ? await db.from("post_reports").insert({ ...base, post_id: body.id })
    : await db.from("content_reports").insert({ ...base, target_type: body.target, target_id: body.id });
  if (error) throw error; // 23505 => "That already exists." (already reported)
  return created({ reported: true });
});
