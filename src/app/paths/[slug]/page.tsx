import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Layers } from "lucide-react";
import { getSafeServerDb } from "@/lib/server-data";

export const dynamic = "force-dynamic";

export default async function LearningPathPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const db = await getSafeServerDb();
  if (!db) notFound();

  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug);
  const { data } = await db
    .from("learning_paths")
    .select(
      "id, slug, title, description, difficulty, items:learning_path_topics(position, topic:topics(id, slug, title, summary, difficulty))"
    )
    .eq(isUuid ? "id" : "slug", slug)
    .maybeSingle();

  if (!data) notFound();

  const items = ((data.items ?? []) as unknown as Array<{
    position: number;
    topic: { id: string; slug: string; title: string; summary: string | null; difficulty: string } | null;
  }>).sort((a, b) => a.position - b.position);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <Link href="/library" className="font-mono text-xs text-[var(--fg-muted)] hover:underline">
        ← Back to Knowledge Library
      </Link>

      <header className="mt-4 border-b border-[var(--border-subtle)] pb-6">
        <div className="flex items-center gap-2 font-mono text-xs uppercase text-[var(--accent-bronze)]">
          <Layers className="h-4 w-4" />
          <span>Learning Path • {data.difficulty}</span>
        </div>
        <h1 className="font-display mt-2 text-4xl text-[var(--fg-primary)] sm:text-5xl">
          {data.title}
        </h1>
        {data.description && (
          <p className="mt-3 text-sm leading-relaxed text-[var(--fg-secondary)]">{data.description}</p>
        )}
      </header>

      <ol className="mt-8 space-y-3">
        {items.map((item, idx) =>
          item.topic ? (
            <li key={item.topic.id}>
              <Link
                href={`/topics/${item.topic.slug}`}
                className="arete-card flex items-center justify-between gap-4 rounded-xl p-5"
              >
                <div className="flex items-start gap-4">
                  <span className="font-mono text-sm font-semibold text-[var(--accent-bronze)]">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h2 className="font-semibold text-[var(--fg-primary)]">{item.topic.title}</h2>
                    {item.topic.summary && (
                      <p className="mt-1 text-xs text-[var(--fg-secondary)]">{item.topic.summary}</p>
                    )}
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[var(--fg-muted)]" />
              </Link>
            </li>
          ) : null
        )}
      </ol>
    </div>
  );
}
