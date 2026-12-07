import { NextResponse } from 'next/server';
import { getDomainGuide } from '@/data/domain-knowledge-guides';
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit';
import {
  fetchLiveRssArticles,
  mapCategoryToRssVertical,
  type LiveRssArticle,
} from '@/lib/rss';

export interface LiveTopicVideo {
  id: string;
  title: string;
  channel: string;
  url: string;
  embedUrl: string | null;
  thumbnailUrl: string | null;
  viewCount: number | null;
  durationSeconds: number | null;
  durationLabel: string | null;
  language: 'en' | 'hi';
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
      durationSeconds: 912,
      durationLabel: '15m 12s',
      language: 'en',
      description: 'Visual lecture on prior beliefs, likelihood updates, and conditional probability.',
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
      durationSeconds: 1850,
      durationLabel: '30m 50s',
      language: 'en',
      description: 'Full lecture exploring Prisoner’s Dilemma, tit-for-tat, and Nash equilibrium.',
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
      durationSeconds: 1024,
      durationLabel: '17m 04s',
      language: 'en',
      description: 'Geometric foundation of derivatives, integrals, and limits.',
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
      durationSeconds: 591,
      durationLabel: '9m 51s',
      language: 'en',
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
      durationSeconds: 1035,
      durationLabel: '17m 15s',
      language: 'en',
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
      durationSeconds: 1153,
      durationLabel: '19m 13s',
      language: 'en',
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
      durationSeconds: 1860,
      durationLabel: '31m 00s',
      language: 'en',
      description: 'Complete 30-minute breakdown of credit cycles, productivity, and central banking.',
    },
    {
      id: '3ez10ADR_gM',
      title: 'Intro to Economics: Crash Course Econ #1',
      channel: 'CrashCourse',
      url: 'https://www.youtube.com/watch?v=3ez10ADR_gM',
      embedUrl: 'https://www.youtube-nocookie.com/embed/3ez10ADR_gM',
      thumbnailUrl: 'https://i.ytimg.com/vi/3ez10ADR_gM/hqdefault.jpg',
      viewCount: null,
      durationSeconds: 728,
      durationLabel: '12m 08s',
      language: 'en',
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
      durationSeconds: 574,
      durationLabel: '9m 34s',
      language: 'en',
      description: 'Harappa, Mohenjo-daro, urban sanitation, and Bronze Age trade.',
    },
  ],
  preamble: [
    {
      id: '0U9KDQnIsKc',
      title: 'Samvidhaan — Episode 1: Making of the Constitution of India',
      channel: 'Sansad TV / Rajya Sabha TV',
      url: 'https://www.youtube.com/watch?v=0U9KDQnIsKc',
      embedUrl: 'https://www.youtube-nocookie.com/embed/0U9KDQnIsKc',
      thumbnailUrl: 'https://i.ytimg.com/vi/0U9KDQnIsKc/hqdefault.jpg',
      viewCount: null,
      durationSeconds: 3240,
      durationLabel: '54m 00s',
      language: 'hi',
      description: 'Authoritative historical reconstruction of the Constituent Assembly debates in Hindi/English.',
    },
  ],
  stoicism: [
    {
      id: 'R9OCA6Ufe-0',
      title: 'The Philosophy of Stoicism — Complete Lecture Overview',
      channel: 'TED-Ed / Massimo Pigliucci',
      url: 'https://www.youtube.com/watch?v=R9OCA6Ufe-0',
      embedUrl: 'https://www.youtube-nocookie.com/embed/R9OCA6Ufe-0',
      thumbnailUrl: 'https://i.ytimg.com/vi/R9OCA6Ufe-0/hqdefault.jpg',
      viewCount: null,
      durationSeconds: 315,
      durationLabel: '5m 15s',
      language: 'en',
      description: 'Core tenets of Zeno, Seneca, Epictetus, and Marcus Aurelius.',
    },
  ],
};

function cleanTopicQuery(topicName: string): string {
  return topicName.replace(/\s*—\s*Core Foundations$/i, '').trim();
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function parseIsoDuration(iso: string | undefined): {
  seconds: number | null;
  label: string | null;
} {
  if (!iso) return { seconds: null, label: null };
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso);
  if (!m) return { seconds: null, label: null };
  const h = Number(m[1] ?? 0);
  const min = Number(m[2] ?? 0);
  const s = Number(m[3] ?? 0);
  const total = h * 3600 + min * 60 + s;
  const label = h > 0 ? `${h}h ${min}m` : min > 0 ? `${min}m ${s}s` : `${s}s`;
  return { seconds: total, label };
}

function scoreLectureFit(
  topicQuery: string,
  title: string,
  description: string,
  channel: string,
  durationSeconds: number | null
): number {
  let score = 0;
  const tLow = title.toLowerCase();
  const dLow = description.toLowerCase();
  const cLow = channel.toLowerCase();
  const qLow = topicQuery.toLowerCase();

  if (tLow.includes(qLow)) score += 50;
  const words = qLow.split(/\s+/).filter((w) => w.length > 2);
  for (const w of words) {
    if (tLow.includes(w)) score += 18;
    if (dLow.includes(w)) score += 5;
  }

  // Reward complete educational lectures, NOT clickbait shorts
  const lectureSignals = [
    'lecture',
    'explained',
    'complete',
    'full',
    'course',
    'chapter',
    'class',
    'introduction',
    'foundation',
    'concept',
    'analysis',
    'tutorial',
    'mit',
    'stanford',
    'harvard',
    'khan',
    '3blue1brown',
    'crashcourse',
    'nptel',
    'drishti',
    'studyiq',
    'vikas divyakirti',
    'sansad tv',
    'khan sir',
  ];
  for (const sig of lectureSignals) {
    if (tLow.includes(sig) || cLow.includes(sig) || dLow.includes(sig)) {
      score += 12;
    }
  }

  // Ideal educational duration (6 min to 90 min)
  if (durationSeconds !== null) {
    if (durationSeconds >= 360 && durationSeconds <= 5400) score += 20;
    else if (durationSeconds >= 240) score += 8;
  }

  return score;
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
      url:
        sumJson.content_urls?.desktop?.page ??
        `https://en.wikipedia.org/wiki/${encodeURIComponent(topTitle)}`,
      thumbnailUrl: sumJson.thumbnail?.source ?? null,
    };
  } catch {
    return null;
  }
}

async function fetchYouTubeLanguageLectures(
  apiKey: string,
  topicQuery: string,
  subjectHint: string,
  lang: 'en' | 'hi'
): Promise<Array<LiveTopicVideo & { fitScore: number }>> {
  const qText =
    lang === 'hi'
      ? `${topicQuery} ${subjectHint} full lecture explained hindi`
      : `${topicQuery} ${subjectHint} full lecture OR complete explanation`;

  try {
    // Query medium (4-20m) and long (>20m) educational videos ordered by relevance (never Shorts / never viral views)
    const [medRes, longRes] = await Promise.all([
      fetch(
        `https://www.googleapis.com/youtube/v3/search?${new URLSearchParams({
          part: 'snippet',
          type: 'video',
          videoEmbeddable: 'true',
          safeSearch: 'strict',
          order: 'relevance',
          videoDuration: 'medium',
          maxResults: '6',
          relevanceLanguage: lang,
          q: qText,
          key: apiKey,
        }).toString()}`,
        { next: { revalidate: 86400 } }
      ),
      lang === 'en'
        ? fetch(
            `https://www.googleapis.com/youtube/v3/search?${new URLSearchParams({
              part: 'snippet',
              type: 'video',
              videoEmbeddable: 'true',
              safeSearch: 'strict',
              order: 'relevance',
              videoDuration: 'long',
              maxResults: '4',
              relevanceLanguage: 'en',
              q: `${topicQuery} complete lecture course`,
              key: apiKey,
            }).toString()}`,
            { next: { revalidate: 86400 } }
          )
        : Promise.resolve(null),
    ]);

    const idsSet = new Set<string>();
    for (const res of [medRes, longRes]) {
      if (!res || !res.ok) continue;
      const json = await res.json();
      for (const item of json?.items ?? []) {
        const vid = item?.id?.videoId;
        if (vid) idsSet.add(vid);
      }
    }

    const ids = Array.from(idsSet).slice(0, 10);
    if (ids.length === 0) return [];

    const statsRes = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?${new URLSearchParams({
        part: 'snippet,contentDetails,statistics',
        id: ids.join(','),
        key: apiKey,
      }).toString()}`,
      { next: { revalidate: 86400 } }
    );
    if (!statsRes.ok) return [];

    const statsJson = await statsRes.json();
    const out: Array<LiveTopicVideo & { fitScore: number }> = [];

    for (const item of statsJson?.items ?? []) {
      const title = decodeHtmlEntities(item.snippet?.title ?? 'Educational Lecture');
      const description = decodeHtmlEntities(item.snippet?.description ?? '');
      const channel = decodeHtmlEntities(item.snippet?.channelTitle ?? 'YouTube Educator');
      const lower = `${title} ${description}`.toLowerCase();

      // Strictly exclude Shorts and micro clips under 4 minutes (240s)
      if (lower.includes('#shorts') || lower.includes('#short') || lower.includes('/shorts/')) {
        continue;
      }

      const { seconds, label } = parseIsoDuration(item.contentDetails?.duration);
      if (seconds !== null && seconds < 240) {
        continue;
      }

      const fitScore = scoreLectureFit(topicQuery, title, description, channel, seconds);
      out.push({
        id: item.id,
        title,
        channel,
        url: `https://www.youtube.com/watch?v=${item.id}`,
        embedUrl: `https://www.youtube-nocookie.com/embed/${item.id}`,
        thumbnailUrl:
          item.snippet?.thumbnails?.high?.url ??
          item.snippet?.thumbnails?.medium?.url ??
          `https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`,
        viewCount: item.statistics?.viewCount ? Number(item.statistics.viewCount) : null,
        durationSeconds: seconds,
        durationLabel: label,
        language: lang,
        description: description.slice(0, 220),
        fitScore,
      });
    }

    out.sort((a, b) => b.fitScore - a.fitScore);
    return out;
  } catch {
    return [];
  }
}

async function fetchYouTubeLectures(
  query: string,
  subjectHint: string
): Promise<{
  configured: boolean;
  videos: LiveTopicVideo[];
}> {
  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (!apiKey) {
    return { configured: false, videos: [] };
  }

  const [enList, hiList] = await Promise.all([
    fetchYouTubeLanguageLectures(apiKey, query, subjectHint, 'en'),
    fetchYouTubeLanguageLectures(apiKey, query, subjectHint, 'hi'),
  ]);

  const seen = new Set<string>();
  const merged: LiveTopicVideo[] = [];

  for (const item of [...enList.slice(0, 4), ...hiList.slice(0, 2)]) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    const { fitScore: _unused, ...clean } = item;
    merged.push(clean);
  }

  return { configured: true, videos: merged };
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
  const subjectHint = (searchParams.get('subject') ?? '').trim();
  const categoryCode = searchParams.get('category') ?? 'A';
  const programType = searchParams.get('program') ?? 'general';

  if (!rawTopic) {
    return NextResponse.json({ error: 'topic parameter is required' }, { status: 400 });
  }

  const cleanQuery = cleanTopicQuery(rawTopic);
  const normalizedSlug = cleanQuery.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const rssVertical = mapCategoryToRssVertical(categoryCode, programType);

  const [wikipedia, youtube, reddit, rssArticles] = await Promise.all([
    fetchWikipediaSummary(cleanQuery),
    fetchYouTubeLectures(cleanQuery, subjectHint),
    fetchRedditTopPosts(cleanQuery),
    fetchLiveRssArticles({ vertical: rssVertical, query: cleanQuery, limit: 4 }),
  ]);

  const guide = getDomainGuide(categoryCode, programType);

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
        const listMatch = v.url.match(/[?&]list=([^&]+)/);
        const vidId = match?.[1] ?? `guide-${i}`;
        const embedUrl = match?.[1]
          ? `https://www.youtube-nocookie.com/embed/${match[1]}`
          : listMatch?.[1]
            ? `https://www.youtube-nocookie.com/embed/videoseries?list=${listMatch[1]}`
            : null;
        return {
          id: vidId,
          title: v.title,
          channel: v.channel,
          url: v.url,
          embedUrl,
          thumbnailUrl: match?.[1] ? `https://i.ytimg.com/vi/${match[1]}/hqdefault.jpg` : null,
          viewCount: null,
          durationSeconds: null,
          durationLabel: 'Full Lecture',
          language: 'en',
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
    youtubeLectureSearchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(
      `${cleanQuery} full lecture explained`
    )}`,
    youtubeHindiLectureSearchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(
      `${cleanQuery} full lecture in hindi`
    )}`,
    redditConfigured: reddit.configured,
    redditPosts: reddit.posts,
    redditTopSearchUrl: `https://www.reddit.com/search/?q=${encodeURIComponent(
      cleanQuery
    )}&sort=top&t=all`,
    rssVertical,
    rssArticles: rssArticles as LiveRssArticle[],
  });
}
