import { NextResponse } from 'next/server';
import { getKnowledgeCatalog } from '@/lib/queries/knowledge';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const subjectSlug = searchParams.get('subject');
  const difficulty = searchParams.get('difficulty');
  const programType = searchParams.get('program');
  const page = Math.max(1, Number(searchParams.get('page') ?? 1));
  const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') ?? 30)));

  const catalog = await getKnowledgeCatalog();
  let topics = catalog.categories.flatMap((c) =>
    c.subjects.flatMap((s) =>
      s.topics.map((t) => ({
        ...t,
        subject_slug: s.slug,
        subject_name: s.name,
        category_slug: c.slug,
        category_name: c.name,
      }))
    )
  );

  if (subjectSlug) topics = topics.filter((t) => t.subject_slug === subjectSlug);
  if (difficulty) topics = topics.filter((t) => t.difficulty === difficulty);
  if (programType) topics = topics.filter((t) => t.program_type === programType);

  const start = (page - 1) * limit;
  return NextResponse.json({
    isLiveDatabase: catalog.isLiveDatabase,
    total: topics.length,
    page,
    limit,
    topics: topics.slice(start, start + limit),
  });
}
