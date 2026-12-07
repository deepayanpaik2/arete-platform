import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Compass,
  Flame,
  Landmark,
  Layers,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { getSafeServerDb } from "@/lib/server-data";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const db = await getSafeServerDb();

  let categories: Array<{ id: string; code: string; slug: string; name: string; description: string | null }> = [];
  let learningPaths: Array<{ id: string; slug: string; title: string; description: string | null; difficulty: string }> = [];
  let articles: Array<{ id: string; slug: string; title: string; summary: string | null; review_status: string; last_verified_on: string | null }> = [];
  let posts: Array<{ id: string; title: string; score: number; comment_count: number; created_at: string; community: { slug: string; name: string } | null }> = [];
  let contributors: Array<{ id: string; username: string; display_name: string | null; bio: string | null }> = [];
  type DailyTopicCard = {
    id: string;
    slug: string;
    title: string;
    summary: string | null;
    difficulty: string;
    subject: { slug: string; name: string } | null;
  };
  let dailyTopic: DailyTopicCard | null = null;
  let stats = { categories: 0, subjects: 0, topics: 0, lessons: 0, posts: 0, users: 0 };

  if (db) {
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    const [
      catRes,
      subCountRes,
      topicCountRes,
      lessonCountRes,
      postCountRes,
      userCountRes,
      pathsRes,
      articlesRes,
      postsRes,
      dailyRes,
      contribRes,
    ] = await Promise.all([
      db.from("categories").select("id, code, slug, name, description").order("position").limit(8),
      db.from("subjects").select("id", { count: "exact", head: true }),
      db.from("topics").select("id", { count: "exact", head: true }),
      db.from("lessons").select("id", { count: "exact", head: true }).eq("status", "published"),
      db.from("posts").select("id", { count: "exact", head: true }).eq("status", "visible"),
      db.from("profiles").select("id", { count: "exact", head: true }),
      db.from("learning_paths").select("id, slug, title, description, difficulty").eq("status", "published").order("title").limit(4),
      db.from("articles").select("id, slug, title, summary, review_status, last_verified_on").eq("status", "published").order("published_at", { ascending: false }).limit(4),
      db.from("posts").select("id, title, score, comment_count, created_at, community:communities(slug, name)").eq("status", "visible").order("score", { ascending: false }).limit(4),
      db.from("daily_topics").select("day, topic:topics(id, slug, title, summary, difficulty, subject:subjects(slug, name))").eq("day", today).maybeSingle(),
      db.from("profiles").select("id, username, display_name, bio").eq("visibility", "public").order("created_at", { ascending: true }).limit(4),
    ]);

    categories = catRes.data ?? [];
    learningPaths = pathsRes.data ?? [];
    articles = articlesRes.data ?? [];
    posts = (postsRes.data ?? []) as unknown as typeof posts;
    contributors = contribRes.data ?? [];
    stats = {
      categories: 41,
      subjects: subCountRes.count ?? 0,
      topics: topicCountRes.count ?? 0,
      lessons: lessonCountRes.count ?? 0,
      posts: postCountRes.count ?? 0,
      users: userCountRes.count ?? 0,
    };

    const { count: realCatCount } = await db.from("categories").select("id", { count: "exact", head: true });
    stats.categories = realCatCount ?? categories.length;

    if (dailyRes.data?.topic) {
      dailyTopic = dailyRes.data.topic as unknown as DailyTopicCard;
    } else if (stats.topics > 0) {
      const offset = Math.floor(Date.parse(today) / 86_400_000) % stats.topics;
      const fallback = await db
        .from("topics")
        .select("id, slug, title, summary, difficulty, subject:subjects(slug, name)")
        .order("id")
        .range(offset, offset);
      dailyTopic = (fallback.data?.[0] as unknown as DailyTopicCard) ?? null;
    }
  }

  return (
    <div>
      {!db && (
        <div className="border-b border-[var(--accent-bronze)]/30 bg-[var(--accent-bronze-soft)] px-4 py-2.5 text-center text-xs text-[var(--fg-primary)]">
          Connect Supabase environment variables in <code className="font-mono">.env.local</code> and apply{" "}
          <code className="font-mono">supabase/migrations</code> + <code className="font-mono">supabase/seed/seed.sql</code> to load live data.
        </div>
      )}

      {/* HERO */}
      <section className="relative overflow-hidden border-b border-[var(--border-subtle)] bg-meridian-grid">
        <div
          className="pointer-events-none absolute -top-28 right-0 h-96 w-96 rounded-full opacity-20 blur-3xl"
          style={{ background: "radial-gradient(circle, var(--accent-bronze) 0%, transparent 70%)" }}
          aria-hidden="true"
        />

        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-22">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7 animate-editorial-in">
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-1 text-xs font-medium text-[var(--fg-secondary)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-bronze)]" />
                <span className="font-mono uppercase tracking-[0.18em]">
                  Digital Academy • Knowledge Library • Brotherhood
                </span>
              </div>

              <h1 className="font-display mt-6 text-5xl leading-[1.03] text-[var(--fg-primary)] sm:text-6xl lg:text-7xl">
                Become more knowledgeable. Become more capable.{" "}
                <span className="italic text-[var(--accent-bronze)]">Become a better man.</span>
              </h1>

              <p className="mt-6 max-w-2xl text-base leading-relaxed text-[var(--fg-secondary)] sm:text-lg">
                ARETE is an evidence-based digital academy and intellectual community for men aged
                18+. Master complex ideas in clear, plain English—from formal logic, mathematics,
                science, and finance to Indian constitutional literacy, history, oratory, and
                physical performance.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  href="/library"
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 py-3.5 text-sm font-semibold text-[var(--accent-primary-fg)] shadow-sm transition hover:opacity-92"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>Explore Knowledge Library</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-3.5 text-sm font-semibold text-[var(--fg-primary)] transition hover:bg-[var(--bg-muted)]"
                >
                  <span>Sign In with Google</span>
                </Link>
              </div>

              <div className="mt-10 grid grid-cols-2 gap-4 border-t border-[var(--border-subtle)] pt-6 sm:grid-cols-4">
                <div>
                  <p className="font-mono text-2xl font-semibold text-[var(--fg-primary)]">
                    {stats.categories}
                  </p>
                  <p className="text-xs text-[var(--fg-muted)]">Categories</p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-semibold text-[var(--fg-primary)]">
                    {stats.subjects}
                  </p>
                  <p className="text-xs text-[var(--fg-muted)]">Subjects</p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-semibold text-[var(--fg-primary)]">
                    {stats.topics}
                  </p>
                  <p className="text-xs text-[var(--fg-muted)]">Topics</p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-semibold text-[var(--fg-primary)]">
                    {stats.users}
                  </p>
                  <p className="text-xs text-[var(--fg-muted)]">Registered Scholars</p>
                </div>
              </div>
            </div>

            {/* DAILY LEARNING FEATURE */}
            <div className="lg:col-span-5">
              <div className="arete-card rounded-2xl p-6 sm:p-8">
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
                  <div className="flex items-center gap-2">
                    <Flame className="h-4 w-4 text-[var(--accent-bronze)]" />
                    <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                      Daily Learning Feature
                    </span>
                  </div>
                  {dailyTopic && (
                    <span className="rounded-md bg-[var(--bg-muted)] px-2 py-0.5 font-mono text-[11px] uppercase text-[var(--fg-secondary)]">
                      {dailyTopic.difficulty}
                    </span>
                  )}
                </div>

                {dailyTopic ? (
                  <>
                    <p className="mt-4 font-mono text-xs text-[var(--fg-muted)]">
                      {dailyTopic.subject?.name ?? "ARETE Curriculum"}
                    </p>
                    <h2 className="font-display mt-1 text-3xl leading-tight text-[var(--fg-primary)]">
                      {dailyTopic.title}
                    </h2>
                    <p className="mt-3 text-sm leading-relaxed text-[var(--fg-secondary)]">
                      {dailyTopic.summary ||
                        "Explore structured definitions, historical context, practical applications, and primary sources."}
                    </p>
                    <div className="mt-6 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
                      <span className="font-mono text-xs text-[var(--fg-muted)]">Today’s Focus</span>
                      <Link
                        href={`/topics/${dailyTopic.slug}`}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-primary)] hover:underline"
                      >
                        <span>Study Topic</span>
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </>
                ) : (
                  <p className="mt-4 text-sm text-[var(--fg-secondary)]">
                    Daily topic will appear once curriculum topics are seeded in Supabase.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURED KNOWLEDGE CATEGORIES */}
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
            <span>Browse all {stats.categories} categories</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/library?category=${cat.slug}`}
              className="arete-card group flex flex-col justify-between rounded-xl p-5"
            >
              <div>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent-primary)] font-mono text-xs font-bold text-[var(--accent-primary-fg)]">
                  {cat.code}
                </span>
                <h3 className="mt-4 text-lg font-semibold text-[var(--fg-primary)] group-hover:text-[var(--accent-bronze)]">
                  {cat.name}
                </h3>
                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[var(--fg-secondary)]">
                  {cat.description || `Explore structured subjects and topics in ${cat.name}.`}
                </p>
              </div>
              <div className="mt-4 flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)]">
                <span>Open category</span>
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
                  Category AN • National & Regional Programme
                </span>
              </div>
              <h2 className="font-display mt-3 text-3xl text-[var(--fg-primary)]">
                India Knowledge Programme
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--fg-secondary)]">
                Indian History, Constitutional Architecture & Politics, Impartial Political Party
                profiles, all 28 States & 8 Union Territories, dedicated West Bengal & Odisha
                programmes, and date-verified Current Affairs.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/india"
                  className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:opacity-90"
                >
                  <span>Open India Programme</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/current-affairs"
                  className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] px-4 py-2.5 text-xs font-semibold text-[var(--fg-primary)] hover:bg-[var(--bg-muted)]"
                >
                  <span>Current Affairs Desk</span>
                </Link>
              </div>
            </div>

            <div className="arete-card rounded-2xl p-7">
              <div className="flex items-center gap-2.5 text-[var(--accent-crimson)]">
                <Trophy className="h-5 w-5" />
                <span className="font-mono text-xs font-semibold uppercase tracking-[0.18em]">
                  Category AO • 28 Sporting Disciplines
                </span>
              </div>
              <h2 className="font-display mt-3 text-3xl text-[var(--fg-primary)]">
                Sports Knowledge Library
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--fg-secondary)]">
                Structured rules, history, terminology, major competitions, strategies, records, and
                important athletes across 28 global sports—Cricket, Football, Chess, Athletics,
                Formula One, Olympic & Paralympic sports, and Esports.
              </p>
              <Link
                href="/sports"
                className="mt-6 inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--fg-primary)] hover:bg-[var(--bg-muted)]"
              >
                <span>Explore Sports Library</span>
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

        {learningPaths.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--fg-secondary)]">
            No published learning paths yet. Editors can create and publish learning paths inside{" "}
            <Link href="/admin" className="text-[var(--accent-primary)] underline">
              Admin Studio
            </Link>
            .
          </div>
        ) : (
          <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {learningPaths.map((p) => (
              <Link key={p.id} href={`/paths/${p.slug}`} className="arete-card rounded-xl p-6">
                <p className="font-mono text-xs uppercase text-[var(--accent-bronze)]">
                  {p.difficulty}
                </p>
                <h3 className="mt-2 text-lg font-semibold text-[var(--fg-primary)]">{p.title}</h3>
                <p className="mt-2 line-clamp-3 text-xs text-[var(--fg-secondary)]">
                  {p.description}
                </p>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary)]">
                  <Layers className="h-3.5 w-3.5" /> View path →
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* ARTICLES + COMMUNITY + CONTRIBUTORS */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-3">
          <div className="arete-card rounded-2xl p-6">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h2 className="font-display flex items-center gap-2 text-2xl text-[var(--fg-primary)]">
                <Landmark className="h-4 w-4 text-[var(--accent-bronze)]" />
                <span>Verified Articles</span>
              </h2>
              <Link href="/articles" className="text-xs font-semibold text-[var(--accent-primary)] hover:underline">
                All →
              </Link>
            </div>
            {articles.length === 0 ? (
              <p className="mt-4 text-xs text-[var(--fg-muted)]">
                No published articles yet. Verified encyclopedic articles appear here once published.
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {articles.map((a) => (
                  <li key={a.id} className="text-xs">
                    <Link href={`/articles/${a.slug}`} className="font-semibold text-[var(--fg-primary)] hover:underline">
                      {a.title}
                    </Link>
                    <p className="mt-0.5 line-clamp-2 text-[var(--fg-secondary)]">{a.summary}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="arete-card rounded-2xl p-6">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h2 className="font-display flex items-center gap-2 text-2xl text-[var(--fg-primary)]">
                <MessageSquare className="h-4 w-4 text-[var(--accent-bronze)]" />
                <span>Community</span>
              </h2>
              <Link href="/community" className="text-xs font-semibold text-[var(--accent-primary)] hover:underline">
                Forum →
              </Link>
            </div>
            {posts.length === 0 ? (
              <p className="mt-4 text-xs text-[var(--fg-muted)]">
                No community threads yet. Join a subject community and start the first discussion.
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {posts.map((p) => (
                  <li key={p.id} className="text-xs">
                    <Link href={`/community/post/${p.id}`} className="font-semibold text-[var(--fg-primary)] hover:underline">
                      {p.title}
                    </Link>
                    <p className="mt-0.5 font-mono text-[10px] text-[var(--fg-muted)]">
                      {p.community?.name} • {p.score} pts • {p.comment_count} comments
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="arete-card rounded-2xl p-6">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h2 className="font-display flex items-center gap-2 text-2xl text-[var(--fg-primary)]">
                <Users className="h-4 w-4 text-[var(--accent-bronze)]" />
                <span>Scholars</span>
              </h2>
              <Link href="/search?types=user" className="text-xs font-semibold text-[var(--accent-primary)] hover:underline">
                Directory →
              </Link>
            </div>
            {contributors.length === 0 ? (
              <p className="mt-4 text-xs text-[var(--fg-muted)]">
                Public scholar profiles appear here as members join and publish contributions.
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {contributors.map((u) => (
                  <li key={u.id} className="text-xs">
                    <Link href={`/profile/${u.username}`} className="font-semibold text-[var(--fg-primary)] hover:underline">
                      {u.display_name || `@${u.username}`}
                    </Link>
                    <p className="mt-0.5 font-mono text-[10px] text-[var(--fg-muted)]">@{u.username}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* REGISTRATION CALLOUT */}
      <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
        <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 sm:p-10">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] text-[var(--accent-bronze)]">
                <ShieldCheck className="h-4 w-4" />
                <span>Intellectual Honesty Guarantee</span>
              </div>
              <h2 className="font-display mt-3 text-3xl text-[var(--fg-primary)] sm:text-4xl">
                Independent thinking backed by primary sources.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--fg-secondary)]">
                Verified curriculum lessons and encyclopedia articles stay strictly separated from
                community debates, time-sensitive items carry explicit verification dates, and every
                learning goal and quiz attempt persists securely in PostgreSQL.
              </p>
            </div>
            <div className="flex flex-col gap-3 lg:col-span-4 lg:items-end">
              <Link
                href="/login"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 py-3.5 text-sm font-semibold text-[var(--accent-primary-fg)] hover:opacity-90 lg:w-auto"
              >
                <Sparkles className="h-4 w-4" />
                <span>Begin With Google</span>
              </Link>
              <Link
                href="/qa"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] px-6 py-3 text-sm font-medium text-[var(--fg-primary)] hover:bg-[var(--bg-muted)] lg:w-auto"
              >
                <Compass className="h-4 w-4" />
                <span>Explore Q&A</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
