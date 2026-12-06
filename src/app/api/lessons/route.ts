import { NextResponse } from 'next/server';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { FEATURED_LESSONS } from '@/data/featured-lessons';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const topicSlug = searchParams.get('topic');
  const level = searchParams.get('level');
  const page = Math.max(1, Number(searchParams.get('page') ?? 1));
  const limit = Math.min(50, Math.max(1, Number(searchParams.get('limit') ?? 20)));

  const supabase = createSupabasePublicClient();
  if (supabase) {
    let query = supabase
      .from('lessons')
      .select('id, topic_id, slug, title, level, status, reading_time_minutes, is_daily_feature, verification_status, jurisdiction, published_at, updated_at, topics!inner(slug, name)', { count: 'exact' })
      .eq('status', 'published')
      .order('published_at', { ascending: false });

    if (topicSlug) query = query.eq('topics.slug', topicSlug);
    if (level) query = query.eq('level', level);

    const start = (page - 1) * limit;
    const { data, count, error } = await query.range(start, start + limit - 1);

    if (!error && data && data.length > 0) {
      return NextResponse.json({
        isLiveDatabase: true,
        total: count ?? data.length,
        page,
        limit,
        lessons: data,
      });
    }
  }

  let items = FEATURED_LESSONS;
  if (topicSlug) items = items.filter((l) => l.topic_slug === topicSlug);
  if (level) items = items.filter((l) => l.level === level);

  return NextResponse.json({
    isLiveDatabase: false,
    total: items.length,
    page,
    limit,
    lessons: items.map((l) => ({
      slug: l.slug,
      title: l.title,
      level: l.level,
      reading_time_minutes: l.reading_time_minutes,
      topic_slug: l.topic_slug,
      verification_status: l.verification_status,
    })),
  });
}
