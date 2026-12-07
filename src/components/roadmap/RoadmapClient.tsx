'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Compass,
  Flag,
  Search,
  Sparkles,
} from 'lucide-react';
import { PerformanceAnalyticsCharts } from '@/components/visuals/PerformanceAnalyticsCharts';

export interface RoadmapTopicItem {
  slug: string;
  name: string;
  summary: string;
  difficulty: string;
  subjectName: string;
  categoryCode: string;
  categoryName: string;
}

const MASTERY_STAGES = [
  {
    stage: 1,
    title: 'Epistemic Clarity',
    subtitle: 'Logic, Critical Thinking & Cognitive Bias Control',
    codes: ['A', 'Q', 'AI'],
  },
  {
    stage: 2,
    title: 'Quantitative & Natural Laws',
    subtitle: 'Mathematics, Physics, Chemistry & Biology',
    codes: ['B', 'C', 'D', 'E', 'X'],
  },
  {
    stage: 3,
    title: 'Technology & AI Architecture',
    subtitle: 'Computing, Engineering, AI & Design',
    codes: ['G', 'H', 'I', 'Y', 'Z', 'AA', 'AB'],
  },
  {
    stage: 4,
    title: 'Capital, Strategy & Economics',
    subtitle: 'Personal Finance, Markets & Business Execution',
    codes: ['J', 'K', 'L'],
  },
  {
    stage: 5,
    title: 'Civic, Indian & Global Depth',
    subtitle: 'Constitution, History, Law, Geopolitics & Oratory',
    codes: ['N', 'O', 'P', 'R', 'S', 'T', 'U', 'V', 'W', 'AN'],
  },
  {
    stage: 6,
    title: 'Physiology, Discipline & Craft',
    subtitle: 'Strength, Longevity, Survival, Sports & Character',
    codes: ['F', 'M', 'AC', 'AD', 'AE', 'AF', 'AG', 'AH', 'AJ', 'AK', 'AL', 'AM', 'AO'],
  },
] as const;

export function RoadmapClient({
  topics,
  categoriesCount,
  subjectsCount,
}: {
  topics: RoadmapTopicItem[];
  categoriesCount: number;
  subjectsCount: number;
}) {
  const [doneSlugs, setDoneSlugs] = useState<string[]>([]);
  const [activeStage, setActiveStage] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [diffFilter, setDiffFilter] = useState<'all' | 'beginner' | 'intermediate' | 'advanced'>('all');

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem('arete-roadmap-completed');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const raf = window.requestAnimationFrame(() => setDoneSlugs(parsed));
          return () => window.cancelAnimationFrame(raf);
        }
      }
    } catch {
      // ignore
    }
    return undefined;
  }, []);

  function toggleTopicDone(slug: string) {
    setDoneSlugs((prev) => {
      const next = prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug];
      try {
        window.localStorage.setItem('arete-roadmap-completed', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  const stageCounts = useMemo(() => {
    return MASTERY_STAGES.map((st) => {
      const stageTopics = topics.filter((t) =>
        (st.codes as readonly string[]).includes(t.categoryCode)
      );
      const completed = stageTopics.filter((t) => doneSlugs.includes(t.slug)).length;
      const pct =
        stageTopics.length > 0 ? Math.round((completed / stageTopics.length) * 100) : 0;
      return { ...st, total: stageTopics.length, completed, pct };
    });
  }, [topics, doneSlugs]);

  const filteredTopics = useMemo(() => {
    const stageObj =
      activeStage > 0 ? MASTERY_STAGES.find((s) => s.stage === activeStage) : null;
    const q = searchQuery.trim().toLowerCase();

    return topics
      .filter((t) => {
        if (stageObj && !(stageObj.codes as readonly string[]).includes(t.categoryCode)) {
          return false;
        }
        if (diffFilter !== 'all' && t.difficulty !== diffFilter) {
          return false;
        }
        if (q) {
          return (
            t.name.toLowerCase().includes(q) ||
            t.subjectName.toLowerCase().includes(q) ||
            t.categoryName.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .slice(0, 120);
  }, [topics, activeStage, diffFilter, searchQuery]);

  const overallPct =
    topics.length > 0 ? Math.round((doneSlugs.length / topics.length) * 100) : 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
      {/* Header */}
      <header className="animate-editorial-in border-b border-[var(--border-subtle)] pb-8">
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs uppercase tracking-[0.2em] text-[var(--accent-bronze)]">
          <Compass className="h-4 w-4" />
          <span>Performative Curriculum Trajectory</span>
        </div>
        <h1 className="font-display mt-2 text-4xl text-[var(--fg-primary)] sm:text-5xl">
          Road to Mastery
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--fg-secondary)]">
          A six-stage performative roadmap sequencing all {categoriesCount} disciplines,{' '}
          {subjectsCount} subjects, and {topics.length} study topics—combining live capability radar analytics, active study focus, and direct milestone tracking.
        </p>

        {/* Overall Mastery Progress Bar */}
        <div className="mt-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
            <span className="font-semibold text-[var(--fg-primary)]">
              Personal Curriculum Completion: {doneSlugs.length} / {topics.length} Topics ({overallPct}%)
            </span>
            <span className="text-[var(--accent-bronze)]">
              Check off topics below as you master them
            </span>
          </div>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
            <div
              className="h-full rounded-full bg-[var(--accent-bronze)] transition-all duration-500"
              style={{ width: `${Math.max(overallPct, 2)}%` }}
            />
          </div>
        </div>
      </header>

      {/* Performance Analytics Charts */}
      <div className="mt-10">
        <PerformanceAnalyticsCharts />
      </div>

      {/* Interactive 6-Stage Winding Milestone Path (SVG + Cards) */}
      <section className="mt-12">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--accent-bronze)]">
              Sequential Progression Graph
            </p>
            <h2 className="font-display mt-1 text-3xl text-[var(--fg-primary)]">
              6-Stage Mastery Roadmap
            </h2>
          </div>
          {activeStage > 0 && (
            <button
              type="button"
              onClick={() => setActiveStage(0)}
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium hover:bg-[var(--bg-muted)]"
            >
              Show All 6 Stages
            </button>
          )}
        </div>

        {/* SVG Pathway Visual */}
        <div className="mb-6 overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <svg viewBox="0 0 900 120" className="h-24 w-full min-w-[640px]" role="img" aria-label="Six stage progression road">
            <path
              d="M 55 60 Q 170 20, 225 60 T 395 60 T 565 60 T 735 60 T 845 60"
              fill="none"
              stroke="var(--border-strong)"
              strokeWidth="4"
            />
            <path
              d="M 55 60 Q 170 20, 225 60 T 395 60 T 565 60 T 735 60 T 845 60"
              fill="none"
              stroke="var(--accent-bronze)"
              strokeWidth="3"
              className="animate-dash-flow"
            />
            {stageCounts.map((st, idx) => {
              const cx = 55 + idx * 158;
              const isSelected = activeStage === st.stage;
              return (
                <g
                  key={st.stage}
                  onClick={() => setActiveStage(isSelected ? 0 : st.stage)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={cx}
                    cy={60}
                    r={isSelected ? 22 : 18}
                    fill={isSelected ? 'var(--accent-primary)' : 'var(--bg-surface)'}
                    stroke="var(--accent-bronze)"
                    strokeWidth={isSelected ? 3 : 2}
                  />
                  <text
                    x={cx}
                    y={64}
                    textAnchor="middle"
                    fill={isSelected ? 'var(--accent-primary-fg)' : 'var(--fg-primary)'}
                    fontSize="12"
                    fontWeight="700"
                    fontFamily="monospace"
                  >
                    0{st.stage}
                  </text>
                  <text
                    x={cx}
                    y={104}
                    textAnchor="middle"
                    fill="var(--fg-secondary)"
                    fontSize="10"
                    fontWeight="600"
                  >
                    {st.title.split(' ')[0]} ({st.completed}/{st.total})
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* 6 Stage Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 stagger-grid">
          {stageCounts.map((st) => {
            const active = activeStage === st.stage;
            return (
              <button
                key={st.stage}
                type="button"
                onClick={() => setActiveStage(active ? 0 : st.stage)}
                className={`arete-card text-left rounded-2xl p-5 transition ${
                  active ? 'ring-2 ring-[var(--accent-bronze)]' : ''
                }`}
              >
                <div className="flex items-center justify-between font-mono text-xs">
                  <span className="inline-flex items-center gap-1.5 text-[var(--accent-bronze)]">
                    <Flag className="h-3.5 w-3.5" />
                    Stage 0{st.stage}
                  </span>
                  <span className="text-[var(--fg-muted)]">
                    {st.completed}/{st.total} done
                  </span>
                </div>
                <h3 className="font-display mt-2 text-2xl text-[var(--fg-primary)]">
                  {st.title}
                </h3>
                <p className="mt-1 text-xs text-[var(--fg-secondary)]">{st.subtitle}</p>
                <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-500"
                    style={{ width: `${Math.max(st.pct, 3)}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Topic-by-Topic Interactive Checklist */}
      <section className="mt-12">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-muted)]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search across ${topics.length} topics, subjects, or disciplines...`}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-2 pl-9 pr-3 text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {(['all', 'beginner', 'intermediate', 'advanced'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setDiffFilter(lvl)}
                className={`rounded-lg px-3 py-1.5 font-mono text-xs uppercase transition ${
                  diffFilter === lvl
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                    : 'border border-[var(--border-subtle)] text-[var(--fg-secondary)] hover:bg-[var(--bg-muted)]'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        <p className="mb-4 inline-flex items-center gap-1.5 font-mono text-xs text-[var(--fg-muted)]">
          <Sparkles className="h-3.5 w-3.5 text-[var(--accent-bronze)]" />
          Showing {filteredTopics.length} topics (up to 120 per view—filter by stage or search to focus)
        </p>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3 stagger-grid">
          {filteredTopics.map((t) => {
            const done = doneSlugs.includes(t.slug);
            return (
              <div
                key={t.slug}
                className={`arete-card flex flex-col justify-between rounded-xl p-4 ${
                  done ? 'border-[var(--accent-viridian)]/50 bg-[var(--accent-viridian)]/5' : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--accent-bronze)]">
                      {t.categoryCode} • {t.subjectName}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleTopicDone(t.slug)}
                      aria-label={done ? `Unmark ${t.name}` : `Mark ${t.name} mastered`}
                      className="shrink-0 text-[var(--fg-muted)] hover:text-[var(--accent-viridian)]"
                    >
                      {done ? (
                        <CheckCircle2 className="h-5 w-5 text-[var(--accent-viridian)]" />
                      ) : (
                        <Circle className="h-5 w-5" />
                      )}
                    </button>
                  </div>
                  <h3 className="mt-1.5 font-semibold text-sm text-[var(--fg-primary)]">
                    {t.name}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs text-[var(--fg-secondary)]">
                    {t.summary}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[var(--border-subtle)] pt-2.5 text-xs">
                  <span className="font-mono text-[10px] uppercase text-[var(--fg-muted)]">
                    {t.difficulty}
                  </span>
                  <Link
                    href={`/learn/${t.slug}`}
                    className="inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)] hover:underline"
                  >
                    <span>Study Topic</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
