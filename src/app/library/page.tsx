import React, { Suspense } from "react";
import { getSafeServerDb } from "@/lib/server-data";
import {
  LibraryBrowser,
  type LibraryCategory,
  type LibrarySubject,
  type LibraryTopic,
} from "@/components/library/LibraryBrowser";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Knowledge Library",
  description: "Explore the complete expandable curriculum from Category to Subject, Topic, and Lesson.",
};

export default async function LibraryPage() {
  const db = await getSafeServerDb();
  let categories: LibraryCategory[] = [];
  let learningPaths: Array<{ id: string; slug: string; title: string; description: string | null; difficulty: string }> = [];

  if (db) {
    const [catsRes, subsRes, crossRes, topicsRes, pathsRes] = await Promise.all([
      db.from("categories").select("id, code, slug, name, description, position").order("position"),
      db.from("subjects").select("id, category_id, slug, name, description, position").order("position"),
      db.from("subject_categories").select("subject_id, category_id"),
      db.from("topics").select("id, subject_id, slug, title, summary, difficulty, position").order("position"),
      db.from("learning_paths").select("id, slug, title, description, difficulty").eq("status", "published").order("title"),
    ]);

    const topicsBySubject = new Map<string, LibraryTopic[]>();
    for (const t of topicsRes.data ?? []) {
      const arr = topicsBySubject.get(t.subject_id) ?? [];
      arr.push(t as LibraryTopic);
      topicsBySubject.set(t.subject_id, arr);
    }

    const subjectById = new Map<string, LibrarySubject & { category_id: string }>();
    const subjectsByCategory = new Map<string, LibrarySubject[]>();

    for (const s of subsRes.data ?? []) {
      const enriched: LibrarySubject & { category_id: string } = {
        id: s.id,
        category_id: s.category_id,
        slug: s.slug,
        name: s.name,
        description: s.description,
        position: s.position,
        topics: topicsBySubject.get(s.id) ?? [],
      };
      subjectById.set(s.id, enriched);
      const arr = subjectsByCategory.get(s.category_id) ?? [];
      arr.push(enriched);
      subjectsByCategory.set(s.category_id, arr);
    }

    for (const link of crossRes.data ?? []) {
      const sub = subjectById.get(link.subject_id);
      if (sub && sub.category_id !== link.category_id) {
        const arr = subjectsByCategory.get(link.category_id) ?? [];
        arr.push({ ...sub, cross_listed: true });
        subjectsByCategory.set(link.category_id, arr);
      }
    }

    categories = (catsRes.data ?? []).map((c) => ({
      id: c.id,
      code: c.code,
      slug: c.slug,
      name: c.name,
      description: c.description,
      position: c.position,
      subjects: subjectsByCategory.get(c.id) ?? [],
    }));
    learningPaths = pathsRes.data ?? [];
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="border-b border-[var(--border-subtle)] pb-6">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--accent-bronze)]">
          Expandable Taxonomy • Category → Subject → Topic → Lesson
        </p>
        <h1 className="font-display mt-2 text-4xl text-[var(--fg-primary)] sm:text-5xl">
          ARETE Knowledge Library
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--fg-secondary)]">
          Browse the complete database-driven curriculum spanning 39 core disciplines (A–AM), the
          India Knowledge Programme (AN), and the Sports Knowledge Library (AO).
        </p>
      </div>

      <div className="mt-8">
        <Suspense fallback={<div className="h-96 rounded-2xl bg-[var(--bg-muted)] animate-pulse" />}>
          <LibraryBrowser categories={categories} learningPaths={learningPaths} />
        </Suspense>
      </div>
    </div>
  );
}
