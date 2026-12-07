import 'server-only';

export type RssVertical =
  | 'all'
  | 'india'
  | 'science'
  | 'tech'
  | 'philosophy'
  | 'finance'
  | 'health'
  | 'history'
  | 'sports';

export interface RssFeedSource {
  id: string;
  name: string;
  url: string;
  vertical: Exclude<RssVertical, 'all'>;
}

export interface LiveRssArticle {
  id: string;
  title: string;
  link: string;
  sourceName: string;
  vertical: Exclude<RssVertical, 'all'>;
  publishedAt: string | null;
  author: string | null;
  summary: string;
  detailedText: string;
  paragraphs: string[];
  wordCount: number;
  readMinutes: number;
  categories: string[];
}

export const CURATED_RSS_FEEDS: RssFeedSource[] = [
  {
    id: 'indian-express-explained',
    name: 'Indian Express — Explained',
    url: 'https://indianexpress.com/section/explained/feed/',
    vertical: 'india',
  },
  {
    id: 'the-hindu-national',
    name: 'The Hindu — National',
    url: 'https://www.thehindu.com/news/national/feeder/default.rss',
    vertical: 'india',
  },
  {
    id: 'quanta-magazine',
    name: 'Quanta Magazine',
    url: 'https://www.quantamagazine.org/feed/',
    vertical: 'science',
  },
  {
    id: 'sciencedaily-top',
    name: 'ScienceDaily',
    url: 'https://www.sciencedaily.com/rss/top/science.xml',
    vertical: 'science',
  },
  {
    id: 'ars-technica',
    name: 'Ars Technica — Tech',
    url: 'https://feeds.arstechnica.com/arstechnica/technology-lab',
    vertical: 'tech',
  },
  {
    id: 'mit-ai-news',
    name: 'MIT News — AI',
    url: 'https://news.mit.edu/rss/topic/artificial-intelligence2',
    vertical: 'tech',
  },
  {
    id: 'aeon-essays',
    name: 'Aeon Essays',
    url: 'https://aeon.co/feed.rss',
    vertical: 'philosophy',
  },
  {
    id: 'farnam-street',
    name: 'Farnam Street — Mental Models',
    url: 'https://fs.blog/feed/',
    vertical: 'philosophy',
  },
  {
    id: 'marginal-revolution',
    name: 'Marginal Revolution',
    url: 'https://marginalrevolution.com/feed',
    vertical: 'finance',
  },
  {
    id: 'the-hindu-business',
    name: 'The Hindu — Economy & Finance',
    url: 'https://www.thehindu.com/business/feeder/default.rss',
    vertical: 'finance',
  },
  {
    id: 'harvard-health',
    name: 'Harvard Health Publishing',
    url: 'https://www.health.harvard.edu/blog/feed',
    vertical: 'health',
  },
  {
    id: 'bbc-world',
    name: 'BBC World News',
    url: 'https://feeds.bbci.co.uk/news/world/rss.xml',
    vertical: 'history',
  },
  {
    id: 'smithsonian-history',
    name: 'Smithsonian — History',
    url: 'https://www.smithsonianmag.com/rss/history/',
    vertical: 'history',
  },
  {
    id: 'bbc-sport',
    name: 'BBC Sport',
    url: 'https://feeds.bbci.co.uk/sport/rss.xml',
    vertical: 'sports',
  },
];

const ALLOWED_ARTICLE_HOSTS = new Set(
  CURATED_RSS_FEEDS.map((f) => {
    try {
      return new URL(f.url).hostname.replace(/^www\./, '');
    } catch {
      return '';
    }
  }).filter(Boolean)
);

export function mapCategoryToRssVertical(
  categoryCode: string,
  programType = 'general'
): Exclude<RssVertical, 'all'> {
  if (programType === 'india') return 'india';
  if (programType === 'sports') return 'sports';
  const code = categoryCode.toUpperCase();
  if (['A', 'M', 'N', 'O', 'P', 'Q', 'AK', 'AM'].includes(code)) return 'philosophy';
  if (['B', 'C', 'D', 'E', 'X', 'AG', 'AH', 'AJ'].includes(code)) return 'science';
  if (['F', 'AD', 'AF'].includes(code)) return 'health';
  if (['G', 'H', 'I', 'Y', 'Z', 'AA', 'AB', 'AL'].includes(code)) return 'tech';
  if (['J', 'K', 'L'].includes(code)) return 'finance';
  if (['R', 'V', 'W', 'AC'].includes(code)) return 'history';
  if (['S', 'T', 'U', 'AI', 'AN'].includes(code)) return 'india';
  if (code === 'AO') return 'sports';
  return 'philosophy';
}

function unwrapCdata(raw: string): string {
  return raw.replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, '$1').trim();
}

export function decodeXmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#039;/gi, "'")
    .replace(/&rsquo;|&lsquo;/gi, "'")
    .replace(/&rdquo;|&ldquo;/gi, '"')
    .replace(/&mdash;/gi, '—')
    .replace(/&ndash;/gi, '–')
    .replace(/&hellip;/gi, '...');
}

export function htmlToCleanParagraphs(html: string): string[] {
  const withoutNoise = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ');

  const withBreaks = withoutNoise
    .replace(/<(br|hr)\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|blockquote|tr|article|section)>/gi, '\n\n')
    .replace(/<li[^>]*>/gi, '• ');

  const stripped = decodeXmlEntities(withBreaks.replace(/<[^>]+>/g, ' '));
  return stripped
    .split(/\n{2,}/)
    .map((p) => p.replace(/[ \t\r\n]+/g, ' ').trim())
    .filter((p) => p.length > 25);
}

function extractTag(block: string, tagNames: string[]): string {
  for (const tag of tagNames) {
    const escaped = tag.replace(/:/g, '\\:');
    const m = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'i').exec(block);
    if (m?.[1]) return unwrapCdata(m[1]);
  }
  return '';
}

function extractAtomLink(block: string): string {
  const hrefMatch =
    /<link[^>]+rel=["']alternate["'][^>]+href=["']([^"']+)["']/i.exec(block) ??
    /<link[^>]+href=["']([^"']+)["']/i.exec(block);
  if (hrefMatch?.[1]) return hrefMatch[1].trim();
  return extractTag(block, ['link', 'id']).trim();
}

export function parseRssOrAtomXml(
  xml: string,
  source: RssFeedSource
): LiveRssArticle[] {
  const items: LiveRssArticle[] = [];
  const rawBlocks = [
    ...Array.from(xml.matchAll(/<item\b[\s\S]*?<\/item>/gi)).map((m) => m[0]),
    ...Array.from(xml.matchAll(/<entry\b[\s\S]*?<\/entry>/gi)).map((m) => m[0]),
  ];

  for (let i = 0; i < Math.min(rawBlocks.length, 10); i++) {
    const block = rawBlocks[i];
    const titleRaw = extractTag(block, ['title']);
    const title = decodeXmlEntities(titleRaw.replace(/<[^>]+>/g, ' ')).trim();
    const link = decodeXmlEntities(extractAtomLink(block));
    if (!title || !link.startsWith('http')) continue;

    const pubDate = extractTag(block, ['pubDate', 'published', 'updated', 'dc:date']).trim() || null;
    const authorRaw = extractTag(block, ['dc:creator', 'author', 'name']);
    const author = authorRaw
      ? decodeXmlEntities(authorRaw.replace(/<[^>]+>/g, ' ')).trim() || null
      : null;

    const contentHtml =
      extractTag(block, ['content:encoded', 'content']) ||
      extractTag(block, ['description', 'summary']);

    const descHtml = extractTag(block, ['description', 'summary']) || contentHtml;

    const paragraphs = htmlToCleanParagraphs(contentHtml);
    const summaryParagraphs = htmlToCleanParagraphs(descHtml);
    const summary =
      summaryParagraphs[0]?.slice(0, 320) ??
      paragraphs[0]?.slice(0, 320) ??
      `${title} — read the full briefing from ${source.name}.`;

    const detailedText = paragraphs.length > 0 ? paragraphs.join('\n\n') : summary;
    const wordCount = detailedText.split(/\s+/).filter(Boolean).length;
    const readMinutes = Math.max(1, Math.round(wordCount / 180));

    const cats = Array.from(block.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/gi))
      .map((m) => decodeXmlEntities(m[1].replace(/<[^>]+>/g, ' ')).trim())
      .filter(Boolean)
      .slice(0, 4);

    items.push({
      id: `${source.id}-${Buffer.from(link).toString('base64url').slice(0, 16)}`,
      title,
      link,
      sourceName: source.name,
      vertical: source.vertical,
      publishedAt: pubDate,
      author,
      summary,
      detailedText,
      paragraphs: paragraphs.length > 0 ? paragraphs : [summary],
      wordCount,
      readMinutes,
      categories: cats,
    });
  }

  return items;
}

async function fetchSingleFeed(source: RssFeedSource): Promise<LiveRssArticle[]> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    const res = await fetch(source.url, {
      headers: {
        'User-Agent': 'ARETE-Digital-Academy/1.0 (+https://arete-platform.vercel.app)',
        Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9',
      },
      signal: controller.signal,
      next: { revalidate: 1800 },
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const xml = await res.text();
    return parseRssOrAtomXml(xml, source);
  } catch {
    return [];
  }
}

export async function fetchLiveRssArticles(options: {
  vertical?: RssVertical;
  query?: string;
  limit?: number;
} = {}): Promise<LiveRssArticle[]> {
  const vertical = options.vertical ?? 'all';
  const query = options.query?.trim().toLowerCase() ?? '';
  const limit = Math.min(30, Math.max(1, options.limit ?? 14));

  const targetFeeds =
    vertical === 'all'
      ? CURATED_RSS_FEEDS.slice(0, 10)
      : CURATED_RSS_FEEDS.filter((f) => f.vertical === vertical);

  const results = await Promise.all(targetFeeds.map((s) => fetchSingleFeed(s)));
  let combined = results.flat();

  if (query) {
    const words = query.split(/\s+/).filter((w) => w.length > 2);
    combined.sort((a, b) => {
      const aHay = `${a.title} ${a.detailedText} ${a.categories.join(' ')}`.toLowerCase();
      const bHay = `${b.title} ${b.detailedText} ${b.categories.join(' ')}`.toLowerCase();
      const aScore = words.reduce((acc, w) => acc + (aHay.includes(w) ? 1 : 0), 0);
      const bScore = words.reduce((acc, w) => acc + (bHay.includes(w) ? 1 : 0), 0);
      return bScore - aScore;
    });
  } else {
    combined.sort((a, b) => {
      const ta = a.publishedAt ? Date.parse(a.publishedAt) || 0 : 0;
      const tb = b.publishedAt ? Date.parse(b.publishedAt) || 0 : 0;
      return tb - ta;
    });
  }

  return combined.slice(0, limit);
}

export async function fetchFullReadableArticle(rawUrl: string): Promise<{
  url: string;
  paragraphs: string[];
  detailedText: string;
  wordCount: number;
  readMinutes: number;
} | null> {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.replace(/^www\./, '');
    const allowed = Array.from(ALLOWED_ARTICLE_HOSTS).some(
      (h) => host === h || host.endsWith(`.${h}`)
    );
    if (!allowed) return null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(parsed.toString(), {
      headers: {
        'User-Agent': 'ARETE-Digital-Academy/1.0',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: controller.signal,
      next: { revalidate: 3600 },
    });
    clearTimeout(timer);
    if (!res.ok) return null;

    const html = await res.text();
    const articleMatch =
      /<article\b[\s\S]*?>([\s\S]*?)<\/article>/i.exec(html) ??
      /<main\b[\s\S]*?>([\s\S]*?)<\/main>/i.exec(html);
    const slice = articleMatch?.[1] ?? html;

    const pMatches = Array.from(slice.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi))
      .map((m) => decodeXmlEntities(m[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim())
      .filter((p) => p.length > 45 && !/cookie|subscribe|sign up|all rights reserved/i.test(p));

    const paragraphs = pMatches.slice(0, 35);
    if (paragraphs.length === 0) return null;

    const detailedText = paragraphs.join('\n\n');
    const wordCount = detailedText.split(/\s+/).filter(Boolean).length;
    return {
      url: parsed.toString(),
      paragraphs,
      detailedText,
      wordCount,
      readMinutes: Math.max(1, Math.round(wordCount / 180)),
    };
  } catch {
    return null;
  }
}
