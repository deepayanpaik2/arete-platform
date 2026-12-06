import { NextResponse } from 'next/server';
import { getDomainGuide } from '@/data/domain-knowledge-guides';
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit';

export interface LiveTopicVideo {
  id: string;
  title: string;
  channel: string;
  url: string;
  embedUrl: string | null;
  thumbnailUrl: string | null;
  viewCount: number | null;
  description: string;
}

export interface LiveWikipediaSummary {
  title: string;
  description: string;
  extract: string;
  url: string;
  thumbnailUrl: string | null;
}

export interface LiveRedditPost {
  id: string;
  title: string;
  subreddit: string;
  score: number;
  numComments: number;
  url: string;
}

const VERIFIED_TOPIC_VIDEOS: Record<string, LiveTopicVideo[]> = {
  'bayesian-reasoning': [
    {
      id: 'HZGCoVF3YvM',
      title: 'Bayes theorem, the geometry of changing beliefs',
      channel: '3Blue1Brown',
      url: 'https://www.youtube.com/watch?v=HZGCoVF3YvM',
      embedUrl: 'https://www.youtube-nocookie.com/embed/HZGCoVF3YvM',
      thumbnailUrl: 'https://i.ytimg.com/vi/HZGCoVF3YvM/hqdefault.jpg',
      viewCount: null,
      description: 'Visual explanation of prior beliefs, likelihoods, and Bayesian updating.',
    },
  ],
  'game-theory': [
    {
      id: 'mScpHTIi-kM',
      title: 'Once you understand game theory, you understand the world.',
      channel: 'Veritasium',
      url: 'https://www.youtube.com/watch?v=mScpHTIi-kM',
      embedUrl: 'https://www.youtube-nocookie.com/embed/mScpHTIi-kM',
      thumbnailUrl: 'https://i.ytimg.com/vi/mScpHTIi-kM/hqdefault.jpg',
      viewCount: null,
      description: 'Iterated prisoner’s dilemma, Nash equilibria, and strategic cooperation.',
    },
  ],
  calculus: [
    {
      id: 'WUvTyaaNkzM',
      title: 'The essence of calculus',
      channel: '3Blue1Brown',
      url: 'https://www.youtube.com/watch?v=WUvTyaaNkzM',
      embedUrl: 'https://www.youtube-nocookie.com/embed/WUvTyaaNkzM',
      thumbnailUrl: 'https://i.ytimg.com/vi/WUvTyaaNkzM/hqdefault.jpg',
      viewCount: null,
      description: 'Geometric intuition behind derivatives, integrals, and limits.',
    },
  ],
  'linear-algebra': [
    {
      id: 'fNk_zzaMoSs',
      title: 'Vectors | Chapter 1, Essence of linear algebra',
      channel: '3Blue1Brown',
      url: 'https://www.youtube.com/watch?v=fNk_zzaMoSs',
      embedUrl: 'https://www.youtube-nocookie.com/embed/fNk_zzaMoSs',
      thumbnailUrl: 'https://i.ytimg.com/vi/fNk_zzaMoSs/hqdefault.jpg',
      viewCount: null,
      description: 'Visual foundation for vectors, basis, and linear spaces.',
    },
    {
      id: 'PFDu9oVAE-g',
      title: 'Eigenvectors and eigenvalues | Chapter 14, Essence of linear algebra',
      channel: '3Blue1Brown',
      url: 'https://www.youtube.com/watch?v=PFDu9oVAE-g',
      embedUrl: 'https://www.youtube-nocookie.com/embed/PFDu9oVAE-g',
      thumbnailUrl: 'https://i.ytimg.com/vi/PFDu9oVAE-g/hqdefault.jpg',
      viewCount: null,
      description: 'Geometric meaning of eigenvectors and eigenvalues.',
    },
  ],
  'neural-networks': [
    {
      id: 'aircAruvnKk',
      title: 'But what is a neural network? | Deep learning chapter 1',
      channel: '3Blue1Brown',
      url: 'https://www.youtube.com/watch?v=aircAruvnKk',
      embedUrl: 'https://www.youtube-nocookie.com/embed/aircAruvnKk',
      thumbnailUrl: 'https://i.ytimg.com/vi/aircAruvnKk/hqdefault.jpg',
      viewCount: null,
      description: 'Clear visual breakdown of layers, weights, biases, and activations.',
    },
  ],
  macroeconomics: [
    {
      id: 'PHe0bXAIuk0',
      title: 'How The Economic Machine Works',
      channel: 'Ray Dalio (Principles)',
      url: 'https://www.youtube.com/watch?v=PHe0bXAIuk0',
      embedUrl: 'https://www.youtube-nocookie.com/embed/PHe0bXAIuk0',
      thumbnailUrl: 'https://i.ytimg.com/vi/PHe0bXAIuk0/hqdefault.jpg',
      viewCount: null,
      description: '30-minute visual guide to credit cycles, productivity, and central banks.',
    },
    {
      id: '3ez10ADR_gM',
      title: 'Intro to Economics: Crash Course Econ #1',
      channel: 'CrashCourse',
      url: 'https://www.youtube.com/watch?v=3ez10ADR_gM',
      embedUrl: 'https://www.youtube-nocookie.com/embed/3ez10ADR_gM',
      thumbnailUrl: 'https://i.ytimg.com/vi/3ez10ADR_gM/hqdefault.jpg',
      viewCount: null,
      description: 'Introduction to scarcity, incentives, macroeconomics, and markets.',
    },
  ],
  'indus-valley': [
    {
      id: 'n7ndRwqJYDM',
      title: 'Indus Valley Civilization: Crash Course World History #2',
      channel: 'CrashCourse',
      url: 'https://www.youtube.com/watch?v=n7ndRwqJYDM',
      embedUrl: 'https://www.youtube-nocookie.com/embed/n7ndRwqJYDM',
      thumbnailUrl: 'https://i.ytimg.com/vi/n7ndRwqJYDM/hqdefault.jpg',
      viewCount: null,
      description: 'Harappa, Mohenjo-daro, urban sanitation, and Bronze Age trade.',
    },
  ],
};

function cleanTopicQuery(topicName: string): string {
  return topicName.replace(/\s*—\s*Core Foundations$/i, '').trim();
}

async function fetchWikipediaSummary(query: string): Promise<LiveWikipediaSummary | null> {
  try {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      query
    )}&format=json&srlimit=1`;
    const searchRes = await fetch(searchUrl, {
      headers: { 'User-Agent': 'ARETE-Digital-Academy/1.0' },
      next: { revalidate: 86400 },
    });
    if (!searchRes.ok) return null;
    const searchJson = await searchRes.json();
    const topTitle: string | undefined = searchJson?.query?.search?.[0]?.title;
    if (!topTitle) return null;

    const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
      topTitle.replace(/ /g, '_')
    )}`;
    const sumRes = await fetch(summaryUrl, {
      headers: { 'User-Agent': 'ARETE-Digital-Academy/1.0' },
      next: { revalidate: 86400 },
    });
    if (!sumRes.ok) return null;
    const sumJson = await sumRes.json();
    if (!sumJson?.extract) return null;

    return {
      title: sumJson.title ?? topTitle,
      description: sumJson.description ?? '',
      extract: sumJson.extract,
      url: sumJson.content_urls?.desktop?.page ?? `https://en.wikipedia.org/wiki/${encodeURIComponent(topTitle)}`,
      thumbnailUrl: sumJson.thumbnail?.source ?? null,
    };
  } catch {
    return null;
  }
}

async function fetchYouTubeTopVideos(query: string): Promise<{
  configured: boolean;
  videos: LiveTopicVideo[];
}> {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    return { configured: false, videos: [] };
  }

  try {
    const searchParams = new URLSearchParams({
      part: 'snippet',
      type: 'video',
      videoEmbeddable: 'true',
      order: 'viewCount',
      maxResults: '6',
      relevanceLanguage: 'en',
      q: `${query} explained OR lecture OR course`,
      key: apiKey,
    });

    const searchRes = await fetch(
      `https://www.googleapis.com/youtube/v3/search?${searchParams.toString()}`,
      { next: { revalidate: 43200 } }
    );
    if (!searchRes.ok) {
      return { configured: true, videos: [] };
    }

    const searchJson = await searchRes.json();
    const ids = (searchJson?.items ?? [])
      .map((item: { id?: { videoId?: string } }) => item.id?.videoId)
      .filter(Boolean) as string[];

    if (ids.length === 0) return { configured: true, videos: [] };

    const statsParams = new URLSearchParams({
      part: 'snippet,statistics',
      id: ids.join(','),
      key: apiKey,
    });

    const statsRes = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?${statsParams.toString()}`,
      { next: { revalidate: 43200 } }
    );
    if (!statsRes.ok) return { configured: true, videos: [] };

    const statsJson = await statsRes.json();
    const videos: LiveTopicVideo[] = (statsJson?.items ?? []).map(
      (item: {
        id: string;
        snippet?: {
          title?: string;
          channelTitle?: string;
          description?: string;
          thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
        };
        statistics?: { viewCount?: string };
      }) => ({
        id: item.id,
        title: item.snippet?.title ?? 'Educational Video',
        channel: item.snippet?.channelTitle ?? 'YouTube',
        url: `https://www.youtube.com/watch?v=${item.id}`,
        embedUrl: `https://www.youtube-nocookie.com/embed/${item.id}`,
        thumbnailUrl:
          item.snippet?.thumbnails?.high?.url ??
          item.snippet?.thumbnails?.medium?.url ??
          `https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`,
        viewCount: item.statistics?.viewCount ? Number(item.statistics.viewCount) : null,
        description: (item.snippet?.description ?? '').slice(0, 180),
      })
    );

    videos.sort((a, b) => (b.viewCount ?? 0) - (a.viewCount ?? 0));
    return { configured: true, videos };
  } catch {
    return { configured: true, videos: [] };
  }
}

async function fetchRedditTopPosts(query: string): Promise<{
  configured: boolean;
  posts: LiveRedditPost[];
}> {
  const clientId = process.env.REDDIT_CLIENT_ID;
  const clientSecret = process.env.REDDIT_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return { configured: false, posts: [] };
  }

  try {
    const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const tokenRes = await fetch('https://www.reddit.com/api/v1/access_token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'arete-academy-web/1.0',
      },
      body: 'grant_type=client_credentials',
      cache: 'no-store',
    });
    if (!tokenRes.ok) return { configured: true, posts: [] };
    const tokenJson = await tokenRes.json();
    const accessToken: string | undefined = tokenJson?.access_token;
    if (!accessToken) return { configured: true, posts: [] };

    const searchUrl = `https://oauth.reddit.com/search?q=${encodeURIComponent(
      query
    )}&sort=top&t=all&limit=5&type=link`;
    const res = await fetch(searchUrl, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'User-Agent': 'arete-academy-web/1.0',
      },
      next: { revalidate: 21600 },
    });
    if (!res.ok) return { configured: true, posts: [] };

    const json = await res.json();
    const posts: LiveRedditPost[] = (json?.data?.children ?? []).map(
      (child: {
        data: {
          id: string;
          title: string;
          subreddit_name_prefixed: string;
          score: number;
          num_comments: number;
          permalink: string;
        };
      }) => ({
        id: child.data.id,
        title: child.data.title,
        subreddit: child.data.subreddit_name_prefixed,
        score: child.data.score,
        numComments: child.data.num_comments,
        url: `https://www.reddit.com${child.data.permalink}`,
      })
    );
    return { configured: true, posts };
  } catch {
    return { configured: true, posts: [] };
  }
}

export async function GET(request: Request) {
  const rl = checkRateLimit(getClientIdentifier(request), 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }

  const { searchParams } = new URL(request.url);
  const rawTopic = (searchParams.get('topic') ?? '').trim();
  const categoryCode = searchParams.get('category') ?? 'A';
  const programType = searchParams.get('program') ?? 'general';

  if (!rawTopic) {
    return NextResponse.json({ error: 'topic parameter is required' }, { status: 400 });
  }

  const cleanQuery = cleanTopicQuery(rawTopic);
  const normalizedSlug = cleanQuery.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  const [wikipedia, youtube, reddit] = await Promise.all([
    fetchWikipediaSummary(cleanQuery),
    fetchYouTubeTopVideos(cleanQuery),
    fetchRedditTopPosts(cleanQuery),
  ]);

  const guide = getDomainGuide(categoryCode, programType);

  // Merge exact topic videos if YouTube Data API is not configured
  let fallbackVideos: LiveTopicVideo[] = [];
  if (youtube.videos.length === 0) {
    for (const [key, vids] of Object.entries(VERIFIED_TOPIC_VIDEOS)) {
      if (normalizedSlug.includes(key)) {
        fallbackVideos.push(...vids);
      }
    }
    if (fallbackVideos.length === 0) {
      fallbackVideos = guide.videos.map((v, i) => {
        const match = v.url.match(/[?&]v=([^&]+)/);
        const vidId = match?.[1] ?? `guide-${i}`;
        return {
          id: vidId,
          title: v.title,
          channel: v.channel,
          url: v.url,
          embedUrl: match?.[1] ? `https://www.youtube-nocookie.com/embed/${match[1]}` : null,
          thumbnailUrl: match?.[1] ? `https://i.ytimg.com/vi/${match[1]}/hqdefault.jpg` : null,
          viewCount: null,
          description: v.description,
        };
      });
    }
  }

  return NextResponse.json({
    query: cleanQuery,
    wikipedia,
    youtubeConfigured: youtube.configured,
    videos: youtube.videos.length > 0 ? youtube.videos : fallbackVideos,
    youtubeTopViewedSearchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(
      `${cleanQuery} explained lecture`
    )}&sp=CAMSAhAB`,
    redditConfigured: reddit.configured,
    redditPosts: reddit.posts,
    redditTopSearchUrl: `https://www.reddit.com/search/?q=${encodeURIComponent(
      cleanQuery
    )}&sort=top&t=all`,
  });
}
