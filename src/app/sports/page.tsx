import React from "react";
import Link from "next/link";
import { ArrowRight, Info, Trophy } from "lucide-react";
import { getSafeServerDb } from "@/lib/server-data";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Sports Knowledge Library",
  description: "Rules, history, terminology, competitions, strategies, records, and athletes across 28 sports.",
};

export default async function SportsPage() {
  const db = await getSafeServerDb();
  let sports: Array<{
    id: string;
    slug: string;
    name: string;
    topics: Array<{ id: string; slug: string; title: string }>;
  }> = [];

  if (db) {
    const { data: cat } = await db
      .from("categories")
      .select("id")
      .eq("slug", "sports-knowledge")
      .maybeSingle();

    if (cat) {
      const { data: subs } = await db
        .from("subjects")
        .select("id, slug, name, position")
        .eq("category_id", cat.id)
        .order("position");

      const subIds = (subs ?? []).map((s) => s.id);
      const { data: topics } =
        subIds.length > 0
          ? await db
              .from("topics")
              .select("id, subject_id, slug, title, position")
              .in("subject_id", subIds)
              .order("position")
          : { data: [] };

      const bySub = new Map<string, Array<{ id: string; slug: string; title: string }>>();
      for (const t of topics ?? []) {
        const arr = bySub.get(t.subject_id) ?? [];
        arr.push(t);
        bySub.set(t.subject_id, arr);
      }

      sports = (subs ?? []).map((s) => ({
        id: s.id,
        slug: s.slug,
        name: s.name,
        topics: bySub.get(s.id) ?? [],
      }));
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="border-b border-[var(--border-subtle)] pb-8">
        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.2em] text-[var(--accent-crimson)]">
          <Trophy className="h-4 w-4" />
          <span>Category AO • {sports.length} Sporting Disciplines</span>
        </div>
        <h1 className="font-display mt-2 text-4xl text-[var(--fg-primary)] sm:text-5xl">
          Sports Knowledge Library
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--fg-secondary)]">
          Explore official rules, history, terminology, major competitions, tactical strategies,
          records, and iconic athletes across 28 disciplines.
        </p>

        <div className="mt-5 inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs text-[var(--fg-secondary)]">
          <Info className="h-4 w-4 shrink-0 text-[var(--accent-bronze)]" />
          <span>
            Live scores and real-time match statistics are optional external data-provider
            integrations and are never simulated.
          </span>
        </div>
      </header>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sports.map((sport, idx) => (
          <div key={sport.id} className="arete-card rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-[var(--fg-muted)]">
                AO-{String(idx + 1).padStart(2, "0")}
              </span>
              <span className="font-mono text-[11px] text-[var(--accent-bronze)]">
                {sport.topics.length} modules
              </span>
            </div>
            <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)]">{sport.name}</h2>
            <ul className="mt-3 space-y-1 border-t border-[var(--border-subtle)] pt-3">
              {sport.topics.map((t) => (
                <li key={t.id}>
                  <Link
                    href={`/topics/${t.slug}`}
                    className="group flex items-center justify-between rounded-lg px-2 py-1 text-xs text-[var(--fg-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--fg-primary)]"
                  >
                    <span>{t.title}</span>
                    <ArrowRight className="h-3 w-3 opacity-60 group-hover:translate-x-0.5" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
