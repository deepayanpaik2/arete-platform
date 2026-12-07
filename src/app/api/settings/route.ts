import { route, ok, z } from "@/lib/api";
const body = z.object({
  preferences: z.object({ theme: z.enum(["system", "light", "dark"]), reduced_motion: z.boolean(), daily_topic: z.boolean(), tts_voice: z.string().max(200).nullable(), tts_rate: z.number().min(0.5).max(2) }).partial().strict().optional(),
  settings: z.object({ locale: z.string().max(20), timezone: z.string().max(60), email_notifications: z.boolean(), notify_replies: z.boolean(), notify_votes: z.boolean(), notify_announcements: z.boolean() }).partial().strict().optional(),
}).strict();
export const PATCH = route({ access: "user", body }, async ({ db, user, body }) => {
  const id = user!.id;
  if (body.settings?.timezone) {
    try { new Intl.DateTimeFormat("en", { timeZone: body.settings.timezone }); } catch { throw new Error("invalid timezone"); }
  }
  const out: Record<string, unknown> = {};
  if (body.preferences && Object.keys(body.preferences).length) {
    const r = await db.from("user_preferences").update(body.preferences).eq("user_id", id).select().single();
    if (r.error) throw r.error; out.preferences = r.data;
  }
  if (body.settings && Object.keys(body.settings).length) {
    const r = await db.from("user_settings").update(body.settings).eq("user_id", id).select().single();
    if (r.error) throw r.error; out.settings = r.data;
  }
  return ok(out);
});
