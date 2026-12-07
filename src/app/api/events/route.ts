import { route, ok, eventBody, LIMITS } from "@/lib/api";
export const POST = route({ body: eventBody, limit: LIMITS.events, maxBodyBytes: 4000 }, async ({ db, user, body }) => {
  const { error } = await db.from("analytics_events").insert({ event: body.event, props: body.props, user_id: user?.id ?? null });
  if (error) throw error;
  return ok({ recorded: true }, undefined, { status: 202 });
});
