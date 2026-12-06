import { NextResponse } from 'next/server';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { getKnowledgeCatalog } from '@/lib/queries/knowledge';
import { FEATURED_ARTICLES, FEATURED_LESSONS } from '@/data/featured-lessons';
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit';

export async function GET(request: Request) {
  const rl = checkRateLimit(getClientIdentifier(request), 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Search rate limit exceeded' }, { status: 429 });
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get('q') ?? '').trim();
  const type = searchParams.get('type') ?? 'all';
  const page = Math.max(1, Number(searchParams.get('page') ?? 1));
  const limit = Math.min(50, Math.max(1, Number(searchParams.get('limit') ?? 20)));
  const offset = (page - 1) * limit;

  if (!q) {
    return NextResponse.json({ query: '', type, results: [], total: 0, isLiveDatabase: false });
  }

  const supabase = createSupabasePublicClient();
  if (supabase) {
    const { data, error } = await supabase.rpc('global_search', {
      search_query: q,
      entity_filter: type,
      page_limit: limit,
      page_offset: offset,
    });

    if (!error && Array.isArray(data)) {
      return NextResponse.json({
        isLiveDatabase: true,
        query: q,
        type,
        page,
        limit,
        results: data,
      });
    }
  }

  // Fallback search across local taxonomy & featured lessons when Supabase is not configured
  const needle = q.toLowerCase();
  const catalog = await getKnowledgeCatalog();
  const results: Array<{
    entity_type: string;
    entity_id: string;
    slug: string;
    title: string;
    snippet: string;
    rank: number;
    meta: Record<string, unknown>;
  }> = [];

  for (const cat of catalog.categories) {
    if ((type === 'all' || type === 'category') && (cat.name.toLowerCase().includes(needle) || cat.description.toLowerCase().includes(needle))) {
      results.push({
        entity_type: 'category',
        entity_id: cat.id,
        slug: cat.slug,
        title: cat.name,
        snippet: cat.description,
        rank: 0.9,
        meta: { code: cat.code, domain_group: cat.domain_group },
      });
    }
    for (const sub of cat.subjects) {
      if ((type === 'all' || type === 'subject') && sub.name.toLowerCase().includes(needle)) {
        results.push({
          entity_type: 'subject',
          entity_id: sub.id,
          slug: sub.slug,
          title: sub.name,
          snippet: `${cat.name} — ${sub.description}`,
          rank: 0.85,
          meta: { category_slug: cat.slug },
        });
      }
      for (const top of sub.topics) {
        if ((type === 'all' || type === 'topic') && (top.name.toLowerCase().includes(needle) || top.summary.toLowerCase().includes(needle))) {
          results.push({
            entity_type: 'topic',
            entity_id: top.id,
            slug: top.slug,
            title: top.name,
            snippet: top.summary,
            rank: 0.8,
            meta: { difficulty: top.difficulty, program_type: top.program_type },
          });
        }
      }
    }
  }

  if (type === 'all' || type === 'lesson') {
    for (const lesson of FEATURED_LESSONS) {
      if (
        lesson.title.toLowerCase().includes(needle) ||
        (lesson.content.introduction ?? '').toLowerCase().includes(needle)
      ) {
        results.push({
          entity_type: 'lesson',
          entity_id: lesson.slug,
          slug: lesson.topic_slug,
          title: lesson.title,
          snippet: lesson.content.introduction ?? '',
          rank: 0.95,
          meta: { level: lesson.level, reading_time_minutes: lesson.reading_time_minutes },
        });
      }
    }
  }

  if (type === 'all' || type === 'article') {
    for (const art of FEATURED_ARTICLES) {
      if (art.title.toLowerCase().includes(needle) || art.summary.toLowerCase().includes(needle)) {
        results.push({
          entity_type: 'article',
          entity_id: art.slug,
          slug: art.slug,
          title: art.title,
          snippet: art.summary,
          rank: 0.92,
          meta: { temporal_status: art.temporal_status },
        });
      }
    }
  }

  results.sort((a, b) => b.rank - a.rank);

  return NextResponse.json({
    isLiveDatabase: false,
    query: q,
    type,
    page,
    limit,
    total: results.length,
    results: results.slice(offset, offset + limit),
  });
}
