import { route, ok } from "@/lib/api";
export const GET = route({}, async ({ db }) => {
  const { error } = await db.from("platform_settings").select("key").limit(1);
  return ok({ status: error ? "degraded" : "ok", database: !error });
});
