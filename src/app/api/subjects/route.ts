import { NextResponse } from 'next/server';
import { getKnowledgeCatalog } from '@/lib/queries/knowledge';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const categorySlug = searchParams.get('category');

  const catalog = await getKnowledgeCatalog();
  const categories = categorySlug
    ? catalog.categories.filter((c) => c.slug === categorySlug)
    : catalog.categories;

  const subjects = categories.flatMap((c) =>
    c.subjects.map((s) => ({
      ...s,
      category_slug: c.slug,
      category_name: c.name,
      category_code: c.code,
    }))
  );

  return NextResponse.json({
    isLiveDatabase: catalog.isLiveDatabase,
    total: subjects.length,
    subjects,
  });
}
