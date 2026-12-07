import { route, ok } from "@/lib/api";
type Prog = { updated_at: string; lesson: { topic: { subject: { category_id: string } | null } | null } | null };
export const GET = route({ access: "user" }, async ({ db, user }) => {
  const id = user!.id;
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const [streak, recent, done, saved, attempts, goals, active] = await Promise.all([
    db.from("learning_streaks").select("current_streak, longest_streak, last_active_on").eq("user_id", id).maybeSingle(),
    db.from("user_learning_progress").select("lesson_id, status, progress_pct, last_viewed_at, lesson:lessons(id, slug, title)").eq("user_id", id).order("last_viewed_at", { ascending: false }).limit(10),
    db.from("completed_lessons").select("lesson_id", { count: "exact", head: true }).eq("user_id", id),
    db.from("lesson_bookmarks").select("lesson_id, lesson:lessons(id, slug, title)").eq("user_id", id).order("created_at", { ascending: false }).limit(10),
    db.from("quiz_attempts").select("id, quiz_id, score, max_score, passed, created_at").eq("user_id", id).order("created_at", { ascending: false }).limit(10),
    db.from("learning_goals").select("*").eq("user_id", id).is("completed_at", null).order("created_at", { ascending: false }).limit(10),
    db.from("user_learning_progress").select("updated_at, lesson:lessons(topic:topics(subject:subjects(category_id)))").eq("user_id", id).gte("updated_at", since),
  ]);
  const rows = (active.data ?? []) as unknown as Prog[];
  const activity: Record<string, number> = {};
  const cats = new Set<string>();
  for (const r of rows) {
    const d = r.updated_at.slice(0, 10); activity[d] = (activity[d] ?? 0) + 1;
    const c = r.lesson?.topic?.subject?.category_id; if (c) cats.add(c);
  }
  const att = attempts.data ?? [];
  return ok({
    streak: streak.data ?? { current_streak: 0, longest_streak: 0, last_active_on: null },
    completedLessons: done.count ?? 0, inProgress: (recent.data ?? []).filter((r) => r.status === "in_progress"),
    recent: recent.data ?? [], saved: saved.data ?? [], goals: goals.data ?? [],
    quiz: { attempts: att.length, passed: att.filter((a) => a.passed).length, recent: att },
    categoriesExplored: cats.size, activityLast30Days: activity,
  });
});
