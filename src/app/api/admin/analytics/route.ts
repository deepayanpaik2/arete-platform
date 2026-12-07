import { route, ok, LIMITS } from "@/lib/api";
export const GET = route({ access: "admin", limit: LIMITS.admin }, async ({ db }) => {
  const { data, error } = await db.rpc("admin_analytics");
  if (error) throw error;
  return ok(data);
});
