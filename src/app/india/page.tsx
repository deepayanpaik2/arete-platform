import React from "react";
import Link from "next/link";
import { ArrowRight, BookMarked, CalendarClock, Landmark, MapPin, Scale } from "lucide-react";
import { getSafeServerDb } from "@/lib/server-data";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "India Knowledge Programme",
  description:
    "Indian History, Constitution, Politics, Parties, all 28 States & 8 Union Territories, West Bengal & Odisha Special Programmes, and Date-Aware Current Affairs.",
};

export default async function IndiaProgrammePage() {
  const db = await getSafeServerDb();

  let subjects: Array<{
    id: string;
    slug: string;
    name: string;
    topics: Array<{ id: string; slug: string; title: string; difficulty: string }>;
  }> = [];

  if (db) {
    const { data: cat } = await db
      .from("categories")
      .select("id")
      .eq("slug", "india-knowledge-programme")
      .maybeSingle();

    if (cat) {
      const [ownRes, crossRes] = await Promise.all([
        db.from("subjects").select("id, slug, name, position").eq("category_id", cat.id).order("position"),
        db.from("subject_categories").select("subject:subjects(id, slug, name, position)").eq("category_id", cat.id),
      ]);

      const rawSubjects = [
        ...(ownRes.data ?? []),
        ...((crossRes.data ?? [])
          .map((r) => r.subject as unknown as { id: string; slug: string; name: string; position: number } | null)
          .filter(Boolean) as Array<{ id: string; slug: string; name: string; position: number }>),
      ];

      const subIds = rawSubjects.map((s) => s.id);
      const { data: topicsData } =
        subIds.length > 0
          ? await db
              .from("topics")
              .select("id, subject_id, slug, title, difficulty, position")
              .in("subject_id", subIds)
              .order("position")
          : { data: [] };

      const bySub = new Map<string, Array<{ id: string; slug: string; title: string; difficulty: string }>>();
      for (const t of topicsData ?? []) {
        const arr = bySub.get(t.subject_id) ?? [];
        arr.push(t);
        bySub.set(t.subject_id, arr);
      }

      subjects = rawSubjects.map((s) => ({
        id: s.id,
        slug: s.slug,
        name: s.name,
        topics: bySub.get(s.id) ?? [],
      }));
    }
  }

  const bySlug = (slug: string) => subjects.find((s) => s.slug === slug);
  const wb = bySlug("west-bengal-programme");
  const od = bySlug("odisha-programme");
  const con = bySlug("india-constitution-and-politics");
  const parties = bySlug("india-political-parties");
  const states = bySlug("india-states");
  const uts = bySlug("india-union-territories");
  const ca = bySlug("india-current-affairs");
  const indHistory = bySlug("indian-history");

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="border-b border-[var(--border-subtle)] pb-8">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--accent-bronze)]">
          Category AN • National & Regional Curriculum
        </p>
        <h1 className="font-display mt-2 text-4xl text-[var(--fg-primary)] sm:text-5xl">
          India Knowledge Programme
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--fg-secondary)]">
          Comprehensive, strictly non-partisan study of Indian History, Constitutional Law &
          Governance, Political Parties, all 28 States and 8 Union Territories, West Bengal & Odisha
          Special Programmes, and Date-Aware Current Affairs.
        </p>
      </header>

      {/* West Bengal & Odisha */}
      <section className="mt-10 grid gap-6 lg:grid-cols-2">
        {[
          { sub: wb, badge: "Special Programme • East India" },
          { sub: od, badge: "Special Programme • Kalinga & Modern Odisha" },
        ].map(
          ({ sub, badge }) =>
            sub && (
              <div key={sub.id} className="arete-card rounded-2xl p-6 sm:p-7">
                <div className="flex items-center gap-2 font-mono text-xs uppercase text-[var(--accent-bronze)]">
                  <BookMarked className="h-4 w-4" />
                  <span>{badge}</span>
                </div>
                <h2 className="font-display mt-2 text-3xl text-[var(--fg-primary)]">{sub.name}</h2>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {sub.topics.map((t) => (
                    <Link
                      key={t.id}
                      href={`/topics/${t.slug}`}
                      className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-xs font-medium hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
                    >
                      <span className="truncate">{t.title}</span>
                      <ArrowRight className="h-3 w-3 shrink-0 text-[var(--fg-muted)]" />
                    </Link>
                  ))}
                </div>
              </div>
            )
        )}
      </section>

      {/* Constitution, Parties & Indian History */}
      <section className="mt-10 grid gap-6 lg:grid-cols-2">
        {[
          { sub: con, icon: Scale },
          { sub: parties, icon: Landmark },
          { sub: indHistory, icon: Landmark },
        ].map(
          ({ sub, icon: Icon }) =>
            sub && (
              <div key={sub.id} className="arete-card rounded-2xl p-6">
                <div className="flex items-center gap-2 text-[var(--accent-primary)]">
                  <Icon className="h-4 w-4" />
                  <h2 className="font-display text-2xl text-[var(--fg-primary)]">{sub.name}</h2>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {sub.topics.map((t) => (
                    <Link
                      key={t.id}
                      href={`/topics/${t.slug}`}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium hover:border-[var(--accent-bronze)]"
                    >
                      {t.title}
                    </Link>
                  ))}
                </div>
              </div>
            )
        )}

        {/* Current Affairs Desk */}
        <div className="arete-card flex flex-col justify-between rounded-2xl p-6">
          <div>
            <div className="flex items-center gap-2 font-mono text-xs uppercase text-[var(--accent-bronze)]">
              <CalendarClock className="h-4 w-4" />
              <span>Date-Aware Verification Desk</span>
            </div>
            <h2 className="font-display mt-2 text-2xl text-[var(--fg-primary)]">
              {ca?.name ?? "India: Current Affairs"}
            </h2>
            <p className="mt-2 text-xs text-[var(--fg-secondary)]">
              Every time-sensitive brief displays its original publication date, last verified date,
              jurisdiction, primary sources, and current vs. historical status.
            </p>
            {ca && (
              <div className="mt-4 flex flex-wrap gap-2">
                {ca.topics.map((t) => (
                  <Link
                    key={t.id}
                    href={`/topics/${t.slug}`}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium hover:border-[var(--accent-bronze)]"
                  >
                    {t.title}
                  </Link>
                ))}
              </div>
            )}
          </div>
          <div className="mt-5">
            <Link
              href="/current-affairs"
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)]"
            >
              <span>Open Current Affairs Feed</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* 28 States */}
      {states && (
        <section className="mt-12">
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-4">
            <MapPin className="h-5 w-5 text-[var(--accent-bronze)]" />
            <h2 className="font-display text-3xl text-[var(--fg-primary)]">
              All 28 States of India
            </h2>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {states.topics.map((st) => (
              <Link key={st.id} href={`/topics/${st.slug}`} className="arete-card rounded-xl p-4">
                <p className="font-semibold text-[var(--fg-primary)]">{st.title}</p>
                <p className="mt-1 text-[11px] text-[var(--fg-muted)]">
                  Formation, history, geography, districts, economy & governance →
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 8 Union Territories */}
      {uts && (
        <section className="mt-12">
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-4">
            <MapPin className="h-5 w-5 text-[var(--accent-primary)]" />
            <h2 className="font-display text-3xl text-[var(--fg-primary)]">
              All 8 Union Territories
            </h2>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {uts.topics.map((ut) => (
              <Link key={ut.id} href={`/topics/${ut.slug}`} className="arete-card rounded-xl p-4">
                <p className="font-semibold text-[var(--fg-primary)]">{ut.title}</p>
                <p className="mt-1 text-[11px] text-[var(--fg-muted)]">
                  Administration, history, economy & geography →
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
