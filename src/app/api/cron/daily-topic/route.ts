import { timingSafeEqual } from "node:crypto";
import { createAdminDb } from "@/lib/supabase/admin";
import { serverEnv } from "@/lib/env";
import { log } from "@/lib/logger";

/** Vercel Cron calls this with "Authorization: Bearer $CRON_SECRET". Fills the next 7 daily topics. */
export async function GET(req: Request) {
  const secret = serverEnv().CRON_SECRET;
  const got = req.headers.get("authorization") ?? "";
  const want = `Bearer ${secret ?? ""}`;
  const a = Buffer.from(got), b = Buffer.from(want);
  if (!secret || a.length !== b.length || !timingSafeEqual(a, b)) return Response.json({ error: { code: "unauthorized", message: "Unauthorized" } }, { status: 401 });
  const { data, error } = await createAdminDb().rpc("fill_daily_topics", { p_days: 7 });
  if (error) { log("error", "cron failed", { error: error.message }); return Response.json({ error: { code: "internal", message: "failed" } }, { status: 500 }); }
  return Response.json({ data: { added: data } });
}
