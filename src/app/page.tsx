import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Flame,
  Landmark,
  Layers,
  MapPin,
  MessageSquare,
  Route,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  getFeaturedHomepageData,
  getKnowledgeCatalog,
  getPlatformStats,
} from '@/lib/queries/knowledge';
import { DatabaseStatusBanner } from '@/components/ui/DatabaseStatusBanner';
import { Reveal } from '@/components/ui/Reveal';
import { PerformanceAnalyticsCharts } from '@/components/visuals/PerformanceAnalyticsCharts';

export default async function HomePage() {
  const [catalog, stats, featured] = await Promise.all([
    getKnowledgeCatalog('core'),
    getPlatformStats(),
    getFeaturedHomepageData(),
  ]);

  const featuredCategories = catalog.categories.filter((c) => c.is_featured).slice(0, 8);
  const dailyLesson = featured.dailyLesson;

  return (
    <div>
      <DatabaseStatusBanner isLiveDatabase={stats.isLiveDatabase} />

      {/* HERO SECTION */}
      <section className="relative overflow-hidden border-b border-[var(--border-subtle)] bg-meridian-grid">
        <div
          className="pointer-events-none absolute -top-32 right-0 h-96 w-96 rounded-full opacity-25 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--accent-bronze) 0%, transparent 70%)' }}
          aria-hidden="true"
        />

        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7 animate-editorial-in">
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-1 text-xs font-medium text-[var(--fg-secondary)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-bronze)]" />
                <span className="font-mono uppercase tracking-[0.18em]">
                  Digital Academy • Knowledge Library • Brotherhood
                </span>
              </div>

              <h1 className="font-display mt-6 text-5xl leading-[1.03] text-[var(--fg-primary)] sm:text-6xl lg:text-7xl">
                Become more knowledgeable. Become more capable.{' '}
                <span className="italic text-[var(--accent-bronze)]">Become a better man.</span>
              </h1>

              <p className="mt-6 max-w-2xl text-base leading-relaxed text-[var(--fg-secondary)] sm:text-lg">
                ARETE is an evidence-based knowledge academy and intellectual community for men
                aged 18+. Master complex ideas in clear, simple English—from formal logic, science,
                and finance to Indian constitutional literacy, world history, oratory, and physical
                performance.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  href="/library"
                  className="arete-btn inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 py-3.5 text-sm font-semibold text-[var(--accent-primary-fg)] shadow-sm hover:opacity-92"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>Explore Knowledge Library</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/roadmap"
                  className="arete-btn inline-flex items-center gap-2 rounded-xl border border-[var(--accent-bronze)]/50 bg-[var(--accent-bronze-soft)] px-6 py-3.5 text-sm font-semibold text-[var(--fg-primary)] hover:opacity-90"
                >
                  <Route className="h-4 w-4 text-[var(--accent-bronze)]" />
                  <span>Road to Mastery</span>
                </Link>
                <Link
                  href="/auth"
                  className="arete-btn inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-3.5 text-sm font-semibold text-[var(--fg-primary)] hover:bg-[var(--bg-muted)]"
                >
                  <span>Sign In</span>
                </Link>
              </div>

              <div className="mt-10 grid grid-cols-2 gap-4 border-t border-[var(--border-subtle)] pt-6 sm:grid-cols-4">
                <div>
                  <p className="font-mono text-2xl font-semibold text-[var(--fg-primary)]">
                    {stats.categoriesCount}
                  </p>
                  <p className="text-xs text-[var(--fg-muted)]">Knowledge Disciplines</p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-semibold text-[var(--fg-primary)]">
                    {stats.subjectsCount}
                  </p>
                  <p className="text-xs text-[var(--fg-muted)]">Structured Subjects</p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-semibold text-[var(--fg-primary)]">
                    {stats.topicsCount}
                  </p>
                  <p className="text-xs text-[var(--fg-muted)]">Curriculum Topics</p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-semibold text-[var(--fg-primary)]">
                    {stats.isLiveDatabase ? stats.registeredScholarsCount : stats.publishedLessonsCount}
                  </p>
                  <p className="text-xs text-[var(--fg-muted)]">
                    {stats.isLiveDatabase ? 'Registered Members' : 'Published Flagships'}
                  </p>
                </div>
              </div>
            </div>

            {/* DAILY LEARNING FEATURE CARD */}
            <div className="lg:col-span-5">
              <div className="arete-card relative rounded-2xl p-6 sm:p-8">
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
                  <div className="flex items-center gap-2">
                    <Flame className="h-4 w-4 text-[var(--accent-bronze)]" />
                    <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                      Daily Learning Feature
                    </span>
                  </div>
                  <span className="rounded-md bg-[var(--bg-muted)] px-2 py-0.5 font-mono text-[11px] text-[var(--fg-secondary)]">
                    {dailyLesson?.reading_time_minutes ?? 9} min read
                  </span>
                </div>

                <h2 className="font-display mt-5 text-3xl leading-tight text-[var(--fg-primary)]">
                  {dailyLesson?.title ?? 'First Principles Thinking'}
                </h2>

                <p className="mt-3 text-sm leading-relaxed text-[var(--fg-secondary)]">
                  {(dailyLesson?.content as { introduction?: string } | undefined)?.introduction ??
                    'Strip complex problems down to irreducible physical, logical, and economic truths before building original solutions.'}
                </p>

                <div className="mt-6 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
                  <span className="font-mono text-xs uppercase text-[var(--fg-muted)]">
                    Level: {dailyLesson?.level ?? 'beginner'}
                  </span>
                  <Link
                    href={`/learn/${
                      (dailyLesson?.topics as { slug?: string } | undefined)?.slug ??
                      'topic-a-first-principles-thinking'
                    }`}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-primary)] hover:underline"
                  >
                    <span>Study Lesson</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CORE PILLARS / PHILOSOPHY */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-subtle)] pb-6 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--accent-bronze)]">
              01 • Core Curriculum Architecture
            </p>
            <h2 className="font-display mt-2 text-3xl text-[var(--fg-primary)] sm:text-4xl">
              Featured Knowledge Categories
            </h2>
          </div>
          <Link
            href="/library"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-primary)] hover:underline"
          >
            <span>Browse all {stats.categoriesCount} categories</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {featuredCategories.map((cat) => (
            <Link
              key={cat.slug}
              href={`/library?category=${cat.slug}`}
              className="arete-card group flex flex-col justify-between rounded-xl p-5"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg font-mono text-xs font-bold text-white"
                    style={{ backgroundColor: cat.accent_color }}
                  >
                    {cat.code}
                  </span>
                  <span className="font-mono text-xs text-[var(--fg-muted)]">
                    {cat.subjectCount} subjects
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-semibold text-[var(--fg-primary)] group-hover:text-[var(--accent-bronze)]">
                  {cat.name}
                </h3>
                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[var(--fg-secondary)]">
                  {cat.description}
                </p>
              </div>
              <div className="mt-4 flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)]">
                <span>Open taxonomy</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* SPECIAL PROGRAMMES: INDIA + SPORTS */}
      <section className="border-y border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="arete-card rounded-2xl p-7">
              <div className="flex items-center gap-2.5 text-[var(--accent-bronze)]">
                <MapPin className="h-5 w-5" />
                <span className="font-mono text-xs font-semibold uppercase tracking-[0.18em]">
                  Dedicated National & Regional Programme
                </span>
              </div>
              <h2 className="font-display mt-3 text-3xl text-[var(--fg-primary)]">
                The India Knowledge Programme
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--fg-secondary)]">
                Complete, impartial, primary-source study of Indian History, Constitutional Law &
                Governance, Political Parties, all <strong>28 States & 8 Union Territories</strong>,
                dedicated <strong>West Bengal</strong> & <strong>Odisha</strong> programmes, and
                date-verified Current Affairs.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                {['28 States', '8 Union Territories', 'West Bengal', 'Odisha', 'Constitution', 'Current Affairs'].map(
                  (tag) => (
                    <span
                      key={tag}
                      className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-2.5 py-1 font-mono text-[11px] text-[var(--fg-primary)]"
                    >
                      {tag}
                    </span>
                  )
                )}
              </div>
              <Link
                href="/india"
                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:opacity-90"
              >
                <span>Enter India Programme</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="arete-card rounded-2xl p-7">
              <div className="flex items-center gap-2.5 text-[var(--accent-crimson)]">
                <Trophy className="h-5 w-5" />
                <span className="font-mono text-xs font-semibold uppercase tracking-[0.18em]">
                  28 Sporting Disciplines
                </span>
              </div>
              <h2 className="font-display mt-3 text-3xl text-[var(--fg-primary)]">
                Sports Knowledge Library
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--fg-secondary)]">
                Master the rules, tactical systems, terminology, championship history, and milestone
                records across Cricket, Football, Chess, Athletics, Tennis, Formula One, Martial
                Arts, Olympic & Paralympic Sports, and Esports.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                {['Cricket', 'Football', 'Chess', 'Athletics', 'Formula One', 'Olympic Sports'].map(
                  (tag) => (
                    <span
                      key={tag}
                      className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-2.5 py-1 font-mono text-[11px] text-[var(--fg-primary)]"
                    >
                      {tag}
                    </span>
                  )
                )}
              </div>
              <Link
                href="/sports"
                className="mt-6 inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--fg-primary)] hover:bg-[var(--bg-muted)]"
              >
                <span>Explore 28 Sports</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* LEARNING PATHS */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="border-b border-[var(--border-subtle)] pb-6">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--accent-bronze)]">
            02 • Guided Mastery Tracks
          </p>
          <h2 className="font-display mt-2 text-3xl text-[var(--fg-primary)] sm:text-4xl">
            Structured Learning Paths
          </h2>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {featured.learningPaths.map((path: {
            id?: string;
            slug: string;
            title: string;
            description: string;
            difficulty: string;
            estimated_hours: number;
          }) => (
            <div key={path.slug} className="arete-card flex flex-col justify-between rounded-xl p-6">
              <div>
                <div className="flex items-center justify-between font-mono text-xs text-[var(--fg-muted)]">
                  <span className="uppercase text-[var(--accent-bronze)]">{path.difficulty}</span>
                  <span>{path.estimated_hours} hrs</span>
                </div>
                <h3 className="mt-3 text-lg font-semibold text-[var(--fg-primary)]">
                  {path.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[var(--fg-secondary)]">
                  {path.description}
                </p>
              </div>
              <Link
                href={`/library?path=${path.slug}`}
                className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:underline"
              >
                <Layers className="h-3.5 w-3.5" />
                <span>View curriculum sequence</span>
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* VERIFIED ARTICLES + COMMUNITY DISCUSSIONS */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
              <div className="flex items-center gap-2">
                <Landmark className="h-4 w-4 text-[var(--accent-bronze)]" />
                <h2 className="font-display text-2xl text-[var(--fg-primary)]">
                  Verified Knowledge Articles
                </h2>
              </div>
              <Link href="/articles" className="text-xs font-semibold text-[var(--accent-primary)] hover:underline">
                All articles →
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              {featured.articles.map((art: {
                slug: string;
                title: string;
                summary: string;
                temporal_status: string;
              }) => (
                <Link
                  key={art.slug}
                  href={`/articles/${art.slug}`}
                  className="arete-card block rounded-xl p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-[var(--fg-primary)]">{art.title}</h3>
                    <span className="rounded bg-[var(--bg-muted)] px-2 py-0.5 font-mono text-[10px] uppercase text-[var(--fg-muted)]">
                      {art.temporal_status}
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs text-[var(--fg-secondary)]">
                    {art.summary}
                  </p>
                </Link>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-[var(--accent-bronze)]" />
                <h2 className="font-display text-2xl text-[var(--fg-primary)]">
                  Intellectual Communities
                </h2>
              </div>
              <Link href="/community" className="text-xs font-semibold text-[var(--accent-primary)] hover:underline">
                Enter Forum →
              </Link>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {featured.communities.slice(0, 6).map((comm: {
                slug: string;
                name: string;
                description: string;
                banner_color: string;
              }) => (
                <Link
                  key={comm.slug}
                  href={`/community?c=${comm.slug}`}
                  className="arete-card rounded-xl p-4"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: comm.banner_color }}
                    />
                    <span className="text-sm font-semibold text-[var(--fg-primary)]">
                      {comm.name}
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs text-[var(--fg-secondary)]">
                    {comm.description}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* PERFORMATIVE MASTERY ROADMAP & GRAPHS */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <Reveal>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--accent-bronze)]">
                Performative Architecture
              </p>
              <h2 className="font-display mt-1 text-3xl text-[var(--fg-primary)] sm:text-4xl">
                Measure Growth, Follow the Road to Mastery
              </h2>
            </div>
            <Link
              href="/roadmap"
              className="arete-btn inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-primary-fg)]"
            >
              <Route className="h-4 w-4" />
              <span>Open Full 499-Topic Roadmap</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <PerformanceAnalyticsCharts />
        </Reveal>
      </section>

      {/* EDITORIAL PRINCIPLES & REGISTRATION CALLOUT */}
      <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
        <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 sm:p-10">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.18em] text-[var(--accent-bronze)]">
                <ShieldCheck className="h-4 w-4" />
                <span>Intellectual Honesty Guarantee</span>
              </div>
              <h2 className="font-display mt-3 text-3xl text-[var(--fg-primary)] sm:text-4xl">
                Built for independent thinkers—never dogma, hype, or noise.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--fg-secondary)]">
                Verified curriculum articles are kept strictly separate from community debates,
                time-sensitive policies display verification dates, and every lesson moves cleanly
                from plain-English intuition to primary references and knowledge checks.
              </p>
            </div>
            <div className="flex flex-col gap-3 lg:col-span-4 lg:items-end">
              <Link
                href="/auth"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 py-3.5 text-sm font-semibold text-[var(--accent-primary-fg)] hover:opacity-90 lg:w-auto"
              >
                <Sparkles className="h-4 w-4" />
                <span>Create Free Account</span>
              </Link>
              <Link
                href="/qa"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] px-6 py-3 text-sm font-medium text-[var(--fg-primary)] hover:bg-[var(--bg-muted)] lg:w-auto"
              >
                <Compass className="h-4 w-4" />
                <span>Ask a Question in Q&A</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
