import React, { Suspense } from 'react';
import { getKnowledgeCatalog } from '@/lib/queries/knowledge';
import { LibraryBrowser } from '@/components/library/LibraryBrowser';
import { DatabaseStatusBanner } from '@/components/ui/DatabaseStatusBanner';

export const metadata = {
  title: 'Knowledge Library',
  description: 'Browse all 39 core disciplines, the India Knowledge Programme, and 28 Sports.',
};

export default async function LibraryPage() {
  const catalog = await getKnowledgeCatalog();

  return (
    <div>
      <DatabaseStatusBanner isLiveDatabase={catalog.isLiveDatabase} />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="border-b border-[var(--border-subtle)] pb-6">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--accent-bronze)]">
            Expandable Taxonomy • Category → Subject → Topic → Lesson
          </p>
          <h1 className="font-display mt-2 text-4xl text-[var(--fg-primary)] sm:text-5xl">
            ARETE Knowledge Library
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--fg-secondary)]">
            Explore the complete curriculum across {catalog.categories.length} categories: Core
            Academy disciplines (A–AM), the India Knowledge Programme (History, Constitution, 28
            States, 8 Union Territories, West Bengal & Odisha), and 28 Sporting Disciplines.
          </p>
        </div>

        <div className="mt-8">
          <Suspense fallback={<div className="h-96 rounded-2xl bg-[var(--bg-muted)] animate-pulse" />}>
            <LibraryBrowser catalog={catalog} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
