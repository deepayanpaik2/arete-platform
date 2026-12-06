import { NextResponse } from 'next/server';
import { getKnowledgeCatalog } from '@/lib/queries/knowledge';
import type { DomainGroup } from '@/types/database';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const domain = searchParams.get('domain') as DomainGroup | null;
  const page = Math.max(1, Number(searchParams.get('page') ?? 1));
  const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') ?? 50)));

  const catalog = await getKnowledgeCatalog(
    domain && ['core', 'india', 'sports'].includes(domain) ? domain : undefined
  );

  const start = (page - 1) * limit;
  const items = catalog.categories.slice(start, start + limit);

  return NextResponse.json({
    isLiveDatabase: catalog.isLiveDatabase,
    total: catalog.categories.length,
    page,
    limit,
    categories: items,
  });
}
