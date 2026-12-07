'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Flame,
  Plus,
  Target,
  TrendingUp,
} from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import type { ProfileRecord } from '@/types/database';
import { PerformanceAnalyticsCharts } from '@/components/visuals/PerformanceAnalyticsCharts';

interface DashboardData {
  progress: Array<{
    id: string;
    progress_percent: number;
    status: string;
    last_viewed_at: string;
    lessons: { id: string; slug: string; title: string; level: string; reading_time_minutes: number } | null;
    topics: { id: string; slug: string; name: string } | null;
  }>;
  completed: Array<{
    id: string;
    completed_at: string;
    lessons: { id: string; slug: string; title: string; level: string } | null;
  }>;
  streaks: Array<{
    activity_date: string;
    minutes_learned: number;
    lessons_completed: number;
    quizzes_passed: number;
  }>;
  goals: Array<{
    id: string;
    title: string;
    target_lessons: number;
    current_lessons: number;
    target_date: string | null;
    status: string;
  }>;
  quizAttempts: Array<{
    id: string;
    score: number;
    passed: boolean;
    completed_at: string;
    quizzes: { id: string; title: string } | null;
  }>;
}

export function DashboardClient({
  profile,
  learningPaths,
  isLiveDatabase,
}: {
  profile: ProfileRecord | null;
  learningPaths: Array<{ slug: string; title: string; difficulty: string; estimated_hours: number }>;
  isLiveDatabase: boolean;
}) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [bookmarks, setBookmarks] = useState<
    Array<{ id: string; lessons: { title: string; level: string; topics: { slug: string } | null } | null }>
  >([]);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalLessons, setGoalLessons] = useState(5);
  const [loading, setLoading] = useState(true);

  async function loadDashboard() {
    if (!isLiveDatabase || !profile) {
      setLoading(false);
      return;
    }
    const [progRes, bmRes] = await Promise.all([
      fetch('/api/progress'),
      fetch('/api/bookmarks'),
    ]);
    if (progRes.ok) setData(await progRes.json());
    if (bmRes.ok) {
      const bm = await bmRes.json();
      setBookmarks(bm.lessonBookmarks ?? []);
    }
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    if (!isLiveDatabase || !profile) {
      const raf = window.requestAnimationFrame(() => {
        if (active) setLoading(false);
      });
      return () => {
        active = false;
        window.cancelAnimationFrame(raf);
      };
    }

    Promise.all([fetch('/api/progress'), fetch('/api/bookmarks')]).then(
      async ([progRes, bmRes]) => {
        if (!active) return;
        if (progRes.ok) {
          const p = await progRes.json();
          if (active) setData(p);
        }
        if (bmRes.ok) {
          const bm = await bmRes.json();
          if (active) setBookmarks(bm.lessonBookmarks ?? []);
        }
        if (active) setLoading(false);
      }
    );

    return () => {
      active = false;
    };
  }, [profile, isLiveDatabase]);

  // Real-time progress listener across sessions
  useEffect(() => {
    if (!isLiveDatabase || !profile) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`dashboard-progress:${profile.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_learning_progress',
          filter: `user_id=eq.${profile.id}`,
        },
        () => {
          loadDashboard();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id, isLiveDatabase]);

  async function createGoal(e: React.FormEvent) {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    const res = await fetch('/api/progress', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: goalTitle.trim(), target_lessons: Number(goalLessons) }),
    });
    if (res.ok) {
      setGoalTitle('');
      loadDashboard();
    }
  }

  if (!isLiveDatabase || !profile) {
    return (
      <div className="arete-card rounded-2xl p-8 text-center">
        <h2 className="font-display text-3xl text-[var(--fg-primary)]">
          Sign In to Access Your Personal Learning Dashboard
        </h2>
        <p className="mx-auto mt-3 max-w-lg text-sm text-[var(--fg-secondary)]">
          Your completed lessons, reading streaks, quiz history, saved articles, and personal
          mastery goals are stored securely per scholar in PostgreSQL.
        </p>
        <Link
          href="/auth?next=/dashboard"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-[var(--accent-primary-fg)]"
        >
          Continue to Sign In
        </Link>
      </div>
    );
  }

  if (loading) {
    return <div className="h-72 rounded-2xl bg-[var(--bg-muted)] animate-pulse" />;
  }

  const inProgress = (data?.progress ?? []).filter((p) => p.status === 'in_progress');
  const recentlyViewed = (data?.progress ?? []).slice(0, 5);
  const completedCount = data?.completed.length ?? 0;
  const quizAvg =
    data && data.quizAttempts.length > 0
      ? Math.round(
          data.quizAttempts.reduce((acc, q) => acc + q.score, 0) / data.quizAttempts.length
        )
      : null;

  return (
    <div className="space-y-8 animate-editorial-in">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--accent-bronze)]/30 bg-[var(--accent-bronze-soft)] px-5 py-4">
        <p className="text-xs font-medium text-[var(--fg-primary)]">
          Inspect your 6-pillar mastery radar, weekly momentum graph, and all 499 topics on the Performative Roadmap.
        </p>
        <Link
          href="/roadmap"
          className="arete-btn rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)]"
        >
          Open Road to Mastery →
        </Link>
      </div>

      <PerformanceAnalyticsCharts />

      {/* Top KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="arete-card rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
            <span>Learning Streak</span>
            <Flame className="h-4 w-4 text-[var(--accent-bronze)]" />
          </div>
          <p className="font-mono mt-2 text-3xl font-semibold text-[var(--fg-primary)]">
            {profile.current_streak}d
          </p>
          <p className="mt-1 text-xs text-[var(--fg-secondary)]">
            Best: {profile.longest_streak} days
          </p>
        </div>

        <div className="arete-card rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
            <span>Lessons Completed</span>
            <CheckCircle2 className="h-4 w-4 text-[var(--accent-viridian)]" />
          </div>
          <p className="font-mono mt-2 text-3xl font-semibold text-[var(--fg-primary)]">
            {completedCount}
          </p>
          <p className="mt-1 text-xs text-[var(--fg-secondary)]">
            {inProgress.length} currently in progress
          </p>
        </div>

        <div className="arete-card rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
            <span>Quiz Average</span>
            <TrendingUp className="h-4 w-4 text-[var(--accent-primary)]" />
          </div>
          <p className="font-mono mt-2 text-3xl font-semibold text-[var(--fg-primary)]">
            {quizAvg !== null ? `${quizAvg}%` : '—'}
          </p>
          <p className="mt-1 text-xs text-[var(--fg-secondary)]">
            {data?.quizAttempts.length ?? 0} attempts recorded
          </p>
        </div>

        <div className="arete-card rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
            <span>Scholar XP</span>
            <Award className="h-4 w-4 text-[var(--accent-bronze)]" />
          </div>
          <p className="font-mono mt-2 text-3xl font-semibold text-[var(--fg-primary)]">
            {profile.xp_points}
          </p>
          <p className="mt-1 text-xs text-[var(--fg-secondary)]">
            {bookmarks.length} saved lessons
          </p>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          {/* Recently Viewed & In Progress */}
          <section className="arete-card rounded-2xl p-6">
            <h2 className="font-display text-2xl text-[var(--fg-primary)]">
              Recently Viewed & In-Progress Lessons
            </h2>
            {recentlyViewed.length === 0 ? (
              <p className="mt-3 text-xs text-[var(--fg-muted)]">
                You have not opened any lessons yet.{' '}
                <Link href="/library" className="text-[var(--accent-bronze)] hover:underline">
                  Start in the Knowledge Library →
                </Link>
              </p>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {recentlyViewed.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-3 text-xs"
                  >
                    <div>
                      <Link
                        href={`/learn/${item.topics?.slug ?? ''}`}
                        className="font-semibold text-[var(--fg-primary)] hover:underline"
                      >
                        {item.lessons?.title ?? item.topics?.name ?? 'Lesson'}
                      </Link>
                      <p className="mt-0.5 font-mono text-[10px] uppercase text-[var(--fg-muted)]">
                        {item.status.replace('_', ' ')} • {item.progress_percent}%
                      </p>
                    </div>
                    <span className="font-mono text-xs text-[var(--accent-bronze)]">
                      {item.progress_percent}%
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Daily Learning Activity */}
          <section className="arete-card rounded-2xl p-6">
            <h2 className="font-display text-2xl text-[var(--fg-primary)]">
              Daily Learning Activity
            </h2>
            {(data?.streaks.length ?? 0) === 0 ? (
              <p className="mt-3 text-xs text-[var(--fg-muted)]">
                Complete a lesson or knowledge check to log your first active day.
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {data!.streaks.slice(0, 8).map((s) => (
                  <div
                    key={s.activity_date}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs"
                  >
                    <p className="font-mono text-[10px] text-[var(--fg-muted)]">{s.activity_date}</p>
                    <p className="mt-1 font-semibold text-[var(--fg-primary)]">
                      {s.minutes_learned} min
                    </p>
                    <p className="text-[11px] text-[var(--fg-secondary)]">
                      {s.lessons_completed} lessons • {s.quizzes_passed} quizzes
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Learning Paths */}
          <section className="arete-card rounded-2xl p-6">
            <h2 className="font-display text-2xl text-[var(--fg-primary)]">
              Recommended Learning Paths
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {learningPaths.map((p) => (
                <Link
                  key={p.slug}
                  href={`/library?path=${p.slug}`}
                  className="rounded-xl border border-[var(--border-subtle)] p-3.5 hover:border-[var(--border-strong)]"
                >
                  <p className="font-mono text-[10px] uppercase text-[var(--accent-bronze)]">
                    {p.difficulty} • {p.estimated_hours} hrs
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[var(--fg-primary)]">{p.title}</p>
                </Link>
              ))}
            </div>
          </section>
        </div>

        <div className="space-y-6 lg:col-span-5">
          {/* Personal Learning Goals */}
          <section className="arete-card rounded-2xl p-6">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-[var(--accent-bronze)]" />
              <h2 className="font-display text-2xl text-[var(--fg-primary)]">
                Personal Learning Goals
              </h2>
            </div>

            <form onSubmit={createGoal} className="mt-4 space-y-2.5">
              <input
                type="text"
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="e.g., Complete Constitutional Governance Track"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--fg-primary)]"
              />
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={goalLessons}
                  onChange={(e) => setGoalLessons(Number(e.target.value))}
                  aria-label="Target number of lessons"
                  className="w-24 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--fg-primary)]"
                />
                <span className="text-xs text-[var(--fg-muted)]">lessons target</span>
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
                  className="rounded-xl border border-[var(--border-subtle)] p-3 text-xs"
                >
                  <p className="font-semibold text-[var(--fg-primary)]">{g.title}</p>
                  <p className="mt-1 font-mono text-[11px] text-[var(--fg-muted)]">
                    {g.current_lessons} / {g.target_lessons} lessons • {g.status}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          {/* Saved Bookmarks */}
          <section className="arete-card rounded-2xl p-6">
            <div className="flex items-center gap-2">
              <Bookmark className="h-4 w-4 text-[var(--accent-bronze)]" />
              <h2 className="font-display text-2xl text-[var(--fg-primary)]">Saved Lessons</h2>
            </div>
            {bookmarks.length === 0 ? (
              <p className="mt-3 text-xs text-[var(--fg-muted)]">No bookmarked lessons yet.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {bookmarks.map((bm) => (
                  <li key={bm.id} className="text-xs">
                    <Link
                      href={`/learn/${bm.lessons?.topics?.slug ?? ''}`}
                      className="inline-flex items-center gap-1.5 font-medium text-[var(--fg-primary)] hover:underline"
                    >
                      <BookOpen className="h-3.5 w-3.5 text-[var(--accent-bronze)]" />
                      <span>{bm.lessons?.title ?? 'Saved Lesson'}</span>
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
