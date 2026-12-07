import { route, ok } from "@/lib/api";
const SEL = "id, slug, title, summary, difficulty, subject:subjects(slug, name)";
export const GET = route({ cache: "public, s-maxage=600, stale-while-revalidate=3600" }, async ({ db }) => {
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const { data: row } = await db.from("daily_topics").select(`day, topic:topics(${SEL})`).eq("day", day).maybeSingle();
  if (row?.topic) return ok({ day, topic: row.topic, source: "scheduled" });
  // Fallback so the feature works even before the cron has run: stable pick by day number.
  const { count } = await db.from("topics").select("id", { count: "exact", head: true });
  if (!count) return ok({ day, topic: null, source: "none" });
  const offset = Math.floor(Date.parse(day) / 86_400_000) % count;
  const { data } = await db.from("topics").select(SEL).order("id").range(offset, offset);
  return ok({ day, topic: data?.[0] ?? null, source: "fallback" });
});
