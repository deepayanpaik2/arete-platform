import { NextResponse } from 'next/server';
import {
  fetchFullReadableArticle,
  fetchLiveRssArticles,
  type RssVertical,
} from '@/lib/rss';
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit';

const VALID_VERTICALS = new Set<RssVertical>([
  'all',
  'india',
  'science',
  'tech',
  'philosophy',
  'finance',
  'health',
  'history',
  'sports',
]);

export async function GET(request: Request) {
  const rl = checkRateLimit(getClientIdentifier(request), 45, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }

  const { searchParams } = new URL(request.url);
  const mode = searchParams.get('mode') ?? 'feed';

  if (mode === 'article') {
    const url = searchParams.get('url') ?? '';
    const extracted = await fetchFullReadableArticle(url);
    if (!extracted) {
      return NextResponse.json(
        { error: 'Full reader text unavailable for this source.' },
        { status: 404 }
      );
    }
    return NextResponse.json(extracted);
  }

  const rawVert = (searchParams.get('vertical') ?? 'all') as RssVertical;
  const vertical: RssVertical = VALID_VERTICALS.has(rawVert) ? rawVert : 'all';
  const query = searchParams.get('q') ?? '';
  const limit = Number(searchParams.get('limit') ?? '16');

  const articles = await fetchLiveRssArticles({
    vertical,
    query,
    limit: Number.isFinite(limit) ? limit : 16,
  });

  return NextResponse.json({
    vertical,
    count: articles.length,
    articles,
  });
}
