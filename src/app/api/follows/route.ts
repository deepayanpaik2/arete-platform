import { route, ok, noContent, followBody, z, uuid, ApiError } from "@/lib/api";
export const PUT = route({ access: "user", body: followBody }, async ({ db, user, body }) => {
  if (body.userId === user!.id) throw new ApiError(400, "bad_request", "You can't follow yourself.");
  const { error } = await db.from("user_follows").upsert({ follower_id: user!.id, followee_id: body.userId }, { onConflict: "follower_id,followee_id", ignoreDuplicates: true });
  if (error) throw error;
  return ok({ following: true });
});
export const DELETE = route({ access: "user", query: z.object({ userId: uuid }) }, async ({ db, user, query }) => {
  const { error } = await db.from("user_follows").delete().eq("follower_id", user!.id).eq("followee_id", query.userId);
  if (error) throw error;
  return noContent();
});
