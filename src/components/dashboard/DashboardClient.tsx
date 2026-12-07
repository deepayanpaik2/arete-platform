"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Compass,
  Flame,
  Plus,
  Target,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { createBrowserDb } from "@/lib/supabase/browser";

interface DashboardPayload {
  streak: { current_streak: number; longest_streak: number; last_active_on: string | null };
  completedLessons: number;
  inProgress: Array<{
    lesson_id: string;
    status: string;
    progress_pct: number;
    last_viewed_at: string;
    lesson: { id: string; slug: string; title: string } | null;
  }>;
  recent: Array<{
    lesson_id: string;
    status: string;
    progress_pct: number;
    last_viewed_at: string;
    lesson: { id: string; slug: string; title: string } | null;
  }>;
  saved: Array<{
    lesson_id: string;
    lesson: { id: string; slug: string; title: string } | null;
  }>;
  goals: Array<{
    id: string;
    title: string;
    target_type: string;
    target_count: number;
    due_on: string | null;
    completed_at: string | null;
  }>;
  quiz: {
    attempts: number;
    passed: number;
    recent: Array<{ id: string; quiz_id: string; score: number; max_score: number; passed: boolean; created_at: string }>;
  };
  categoriesExplored: number;
  activityLast30Days: Record<string, number>;
}

export function DashboardClient({
  userId,
  learningPaths,
}: {
  userId: string;
  learningPaths: Array<{ id: string; slug: string; title: string; difficulty: string }>;
}) {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [goalTitle, setGoalTitle] = useState("");
  const [goalType, setGoalType] = useState<"lessons" | "minutes" | "days">("lessons");
  const [goalCount, setGoalCount] = useState(5);
  const [loading, setLoading] = useState(true);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await apiFetch<DashboardPayload>("/api/dashboard");
      setData(res.data);
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Failed to load dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Real-time progress sync across sessions
  useEffect(() => {
    try {
      const supabase = createBrowserDb();
      const channel = supabase
        .channel(`dashboard-progress:${userId}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "user_learning_progress", filter: `user_id=eq.${userId}` },
          () => {
            loadDashboard();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    } catch {
      return undefined;
    }
  }, [userId, loadDashboard]);

  async function addGoal(e: React.FormEvent) {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    setErrMsg(null);
    try {
      await apiFetch("/api/goals", {
        method: "POST",
        body: JSON.stringify({
          title: goalTitle.trim(),
          targetType: goalType,
          targetCount: Number(goalCount),
        }),
      });
      setGoalTitle("");
      loadDashboard();
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Failed to add goal.");
    }
  }

  async function completeGoal(goalId: string) {
    try {
      await apiFetch(`/api/goals/${goalId}`, {
        method: "PATCH",
        body: JSON.stringify({ completed: true }),
      });
      loadDashboard();
    } catch {
      // ignore
    }
  }

  async function deleteGoal(goalId: string) {
    try {
      await apiFetch(`/api/goals/${goalId}`, { method: "DELETE" });
      loadDashboard();
    } catch {
      // ignore
    }
  }

  if (loading) {
    return <div className="h-72 rounded-2xl bg-[var(--bg-muted)] animate-pulse" />;
  }

  if (errMsg && !data) {
    return (
      <div className="arete-card rounded-2xl p-8 text-center text-sm text-[var(--accent-crimson)]">
        {errMsg}
      </div>
    );
  }

  const activityEntries = Object.entries(data?.activityLast30Days ?? {}).sort((a, b) =>
    b[0].localeCompare(a[0])
  );

  return (
    <div className="space-y-8">
      {/* KPI CARDS */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="arete-card rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
            <span>Current Streak</span>
            <Flame className="h-4 w-4 text-[var(--accent-bronze)]" />
          </div>
          <p className="font-mono mt-2 text-3xl font-semibold text-[var(--fg-primary)]">
            {data?.streak.current_streak ?? 0}d
          </p>
          <p className="mt-1 text-xs text-[var(--fg-secondary)]">
            Longest: {data?.streak.longest_streak ?? 0} days
          </p>
        </div>

        <div className="arete-card rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
            <span>Completed Lessons</span>
            <CheckCircle2 className="h-4 w-4 text-[var(--accent-viridian)]" />
          </div>
          <p className="font-mono mt-2 text-3xl font-semibold text-[var(--fg-primary)]">
            {data?.completedLessons ?? 0}
          </p>
          <p className="mt-1 text-xs text-[var(--fg-secondary)]">
            {data?.inProgress.length ?? 0} in progress
          </p>
        </div>

        <div className="arete-card rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
            <span>Quiz Performance</span>
            <TrendingUp className="h-4 w-4 text-[var(--accent-primary)]" />
          </div>
          <p className="font-mono mt-2 text-3xl font-semibold text-[var(--fg-primary)]">
            {data?.quiz.passed ?? 0}/{data?.quiz.attempts ?? 0}
          </p>
          <p className="mt-1 text-xs text-[var(--fg-secondary)]">Passed attempts</p>
        </div>

        <div className="arete-card rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
            <span>Categories Explored</span>
            <Compass className="h-4 w-4 text-[var(--accent-bronze)]" />
          </div>
          <p className="font-mono mt-2 text-3xl font-semibold text-[var(--fg-primary)]">
            {data?.categoriesExplored ?? 0}
          </p>
          <p className="mt-1 text-xs text-[var(--fg-secondary)]">
            {data?.saved.length ?? 0} saved lessons
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          {/* Recently Viewed & In Progress */}
          <section className="arete-card rounded-2xl p-6">
            <h2 className="font-display text-2xl text-[var(--fg-primary)]">
              Recently Viewed & In-Progress Lessons
            </h2>
            {(data?.recent.length ?? 0) === 0 ? (
              <p className="mt-3 text-xs text-[var(--fg-muted)]">
                No lessons viewed yet.{" "}
                <Link href="/library" className="text-[var(--accent-bronze)] underline">
                  Browse the Knowledge Library →
                </Link>
              </p>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {data!.recent.map((item) => (
                  <li
                    key={item.lesson_id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-3 text-xs"
                  >
                    <div>
                      <Link
                        href={`/learn/${item.lesson?.id ?? item.lesson_id}`}
                        className="font-semibold text-[var(--fg-primary)] hover:underline"
                      >
                        {item.lesson?.title ?? "Lesson"}
                      </Link>
                      <p className="mt-0.5 font-mono text-[10px] uppercase text-[var(--fg-muted)]">
                        {item.status.replace(/_/g, " ")} • {new Date(item.last_viewed_at).toLocaleDateString()}
                      </p>
                    </div>
                    <span className="font-mono font-semibold text-[var(--accent-bronze)]">
                      {item.progress_pct}%
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* 30-Day Activity */}
          <section className="arete-card rounded-2xl p-6">
            <h2 className="font-display text-2xl text-[var(--fg-primary)]">
              Daily Learning Activity (Last 30 Days)
            </h2>
            {activityEntries.length === 0 ? (
              <p className="mt-3 text-xs text-[var(--fg-muted)]">
                Open or complete any lesson to record daily study activity.
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {activityEntries.slice(0, 12).map(([day, count]) => (
                  <div
                    key={day}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs"
                  >
                    <p className="font-mono text-[10px] text-[var(--fg-muted)]">{day}</p>
                    <p className="mt-1 font-semibold text-[var(--fg-primary)]">{count} actions</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Learning Paths */}
          {learningPaths.length > 0 && (
            <section className="arete-card rounded-2xl p-6">
              <h2 className="font-display text-2xl text-[var(--fg-primary)]">Learning Paths</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {learningPaths.map((p) => (
                  <Link
                    key={p.id}
                    href={`/paths/${p.slug}`}
                    className="rounded-xl border border-[var(--border-subtle)] p-3.5 hover:border-[var(--border-strong)]"
                  >
                    <p className="font-mono text-[10px] uppercase text-[var(--accent-bronze)]">
                      {p.difficulty}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[var(--fg-primary)]">{p.title}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>

        <div className="space-y-6 lg:col-span-5">
          {/* Goals */}
          <section className="arete-card rounded-2xl p-6">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-[var(--accent-bronze)]" />
              <h2 className="font-display text-2xl text-[var(--fg-primary)]">
                Personal Learning Goals
              </h2>
            </div>

            {errMsg && <p className="mt-2 text-xs text-[var(--accent-crimson)]">{errMsg}</p>}

            <form onSubmit={addGoal} className="mt-4 space-y-2.5">
              <input
                type="text"
                required
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="e.g., Master Indian Constitutional Structure"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
              />
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={goalCount}
                  onChange={(e) => setGoalCount(Number(e.target.value))}
                  className="w-20 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                />
                <select
                  value={goalType}
                  onChange={(e) => setGoalType(e.target.value as typeof goalType)}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                >
                  <option value="lessons">lessons</option>
                  <option value="minutes">minutes</option>
                  <option value="days">days</option>
                </select>
                <button
                  type="submit"
                  className="ml-auto inline-flex items-center gap-1 rounded-xl bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Goal</span>
                </button>
              </div>
            </form>

            <ul className="mt-4 space-y-2">
              {(data?.goals ?? []).map((g) => (
                <li
                  key={g.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] p-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[var(--fg-primary)]">{g.title}</p>
                    <p className="font-mono text-[10px] text-[var(--fg-muted)]">
                      Target: {g.target_count} {g.target_type}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => completeGoal(g.id)}
                      className="rounded p-1 text-[var(--accent-viridian)] hover:bg-[var(--bg-muted)]"
                      title="Mark goal complete"
                    >
                      <Award className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteGoal(g.id)}
                      className="rounded p-1 text-[var(--accent-crimson)] hover:bg-[var(--bg-muted)]"
                      title="Delete goal"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Saved Lessons */}
          <section className="arete-card rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bookmark className="h-4 w-4 text-[var(--accent-bronze)]" />
                <h2 className="font-display text-2xl text-[var(--fg-primary)]">Saved Lessons</h2>
              </div>
              <Link href="/bookmarks" className="text-xs font-semibold text-[var(--accent-primary)] hover:underline">
                All →
              </Link>
            </div>
            {(data?.saved.length ?? 0) === 0 ? (
              <p className="mt-3 text-xs text-[var(--fg-muted)]">No bookmarked lessons yet.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {data!.saved.map((bm) => (
                  <li key={bm.lesson_id} className="text-xs">
                    <Link
                      href={`/learn/${bm.lesson?.id ?? bm.lesson_id}`}
                      className="inline-flex items-center gap-1.5 font-medium text-[var(--fg-primary)] hover:underline"
                    >
                      <BookOpen className="h-3.5 w-3.5 text-[var(--accent-bronze)]" />
                      <span>{bm.lesson?.title ?? "Saved Lesson"}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
