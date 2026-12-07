import React, { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { getTopicWithLessons } from '@/lib/queries/knowledge';
import { LessonExperience } from '@/components/lesson/LessonExperience';
import { DatabaseStatusBanner } from '@/components/ui/DatabaseStatusBanner';

async function LessonLoader({ params }: { params: Promise<{ topicSlug: string }> }) {
  const { topicSlug } = await params;
  const data = await getTopicWithLessons(topicSlug);

  if (!data) {
    notFound();
  }

  return (
    <div>
      <DatabaseStatusBanner isLiveDatabase={data.isLiveDatabase} />
      <LessonExperience
        topic={data.topic}
        lessons={data.lessons}
        references={data.references}
        resources={data.resources}
        quizzes={data.quizzes}
        isLiveDatabase={data.isLiveDatabase}
      />
    </div>
  );
}

export default function LearnTopicPage({
  params,
}: {
  params: Promise<{ topicSlug: string }>;
}) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-5xl p-8 h-96 animate-pulse" />}>
      <LessonLoader params={params} />
    </Suspense>
  );
}
