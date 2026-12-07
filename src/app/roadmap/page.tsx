import React, { Suspense } from 'react';
import { getKnowledgeCatalog } from '@/lib/queries/knowledge';
import { RoadmapClient, type RoadmapTopicItem } from '@/components/roadmap/RoadmapClient';

export const metadata = {
  title: 'Road to Mastery — Performative Roadmap',
  description:
    'Interactive six-stage mastery roadmap, capability radar graphs, and topic progress tracker across all 499 ARETE topics.',
};

async function RoadmapLoader() {
  const catalog = await getKnowledgeCatalog();
  const topics: RoadmapTopicItem[] = [];
  let subjectsCount = 0;

  for (const cat of catalog.categories) {
    subjectsCount += cat.subjects.length;
    for (const sub of cat.subjects) {
      for (const top of sub.topics) {
        topics.push({
          slug: top.slug,
          name: top.name,
          summary: top.summary,
          difficulty: top.difficulty,
          subjectName: sub.name,
          categoryCode: cat.code,
          categoryName: cat.name,
        });
      }
    }
  }

  return (
    <RoadmapClient
      topics={topics}
      categoriesCount={catalog.categories.length}
      subjectsCount={subjectsCount}
    />
  );
}

export default function RoadmapPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12">
          <div className="h-96 rounded-2xl bg-[var(--bg-muted)] animate-pulse" />
        </div>
      }
    >
      <RoadmapLoader />
    </Suspense>
  );
}
