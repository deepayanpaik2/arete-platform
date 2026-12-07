import "server-only";
import type { YouTubeLecture } from "@/lib/youtube-utils";
export type { YouTubeLecture } from "@/lib/youtube-utils";

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function formatIsoDuration(iso: string | undefined): string | null {
  if (!iso) return null;
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso);
  if (!m) return null;
  const h = Number(m[1] ?? 0);
  const min = Number(m[2] ?? 0);
  const s = Number(m[3] ?? 0);
  if (h > 0) return `${h}h ${min}m`;
  if (min > 0) return `${min}m ${s}s`;
  return `${s}s`;
}

export async function searchTopYouTubeLectures(
  query: string,
  maxResults = 4
): Promise<{ videos: YouTubeLecture[]; configured: boolean }> {
  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (!apiKey) {
    return { videos: [], configured: false };
  }

  const trimmed = query.trim();
  if (!trimmed) {
    return { videos: [], configured: true };
  }

  const bounded = Math.max(1, Math.min(8, maxResults));

  try {
    const searchParams = new URLSearchParams({
      part: "snippet",
      type: "video",
      order: "viewCount",
      videoEmbeddable: "true",
      safeSearch: "strict",
      relevanceLanguage: "en",
      maxResults: String(bounded),
      q: trimmed,
      key: apiKey,
    });

    const searchRes = await fetch(
      `https://www.googleapis.com/youtube/v3/search?${searchParams.toString()}`,
      { next: { revalidate: 86400 } }
    );
    if (!searchRes.ok) {
      return { videos: [], configured: true };
    }

    const searchJson = (await searchRes.json()) as {
      items?: Array<{
        id?: { videoId?: string };
        snippet?: {
          title?: string;
          channelTitle?: string;
          publishedAt?: string;
          thumbnails?: { medium?: { url?: string }; high?: { url?: string } };
        };
      }>;
    };

    const items = (searchJson.items ?? []).filter((it) => Boolean(it.id?.videoId));
    if (items.length === 0) {
      return { videos: [], configured: true };
    }

    const ids = items.map((it) => it.id!.videoId!).join(",");
    const statsParams = new URLSearchParams({
      part: "statistics,contentDetails,snippet",
      id: ids,
      key: apiKey,
    });

    const statsRes = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?${statsParams.toString()}`,
      { next: { revalidate: 86400 } }
    );

    const statsMap = new Map<
      string,
      { viewCount: number | null; durationLabel: string | null }
    >();

    if (statsRes.ok) {
      const statsJson = (await statsRes.json()) as {
        items?: Array<{
          id?: string;
          statistics?: { viewCount?: string };
          contentDetails?: { duration?: string };
        }>;
      };
      for (const v of statsJson.items ?? []) {
        if (!v.id) continue;
        const vc = v.statistics?.viewCount ? Number(v.statistics.viewCount) : null;
        statsMap.set(v.id, {
          viewCount: vc !== null && Number.isFinite(vc) ? vc : null,
          durationLabel: formatIsoDuration(v.contentDetails?.duration),
        });
      }
    }

    const videos: YouTubeLecture[] = items.map((it) => {
      const vid = it.id!.videoId!;
      const st = statsMap.get(vid);
      const thumb =
        it.snippet?.thumbnails?.high?.url ?? it.snippet?.thumbnails?.medium?.url ?? null;
      return {
        id: vid,
        title: decodeHtmlEntities(it.snippet?.title ?? "Educational Lecture"),
        channelTitle: decodeHtmlEntities(it.snippet?.channelTitle ?? "YouTube Creator"),
        publishedAt: it.snippet?.publishedAt ?? "",
        thumbnailUrl: thumb,
        viewCount: st?.viewCount ?? null,
        durationLabel: st?.durationLabel ?? null,
        watchUrl: `https://www.youtube.com/watch?v=${vid}`,
        embedUrl: `https://www.youtube-nocookie.com/embed/${vid}`,
      };
    });

    videos.sort((a, b) => (b.viewCount ?? 0) - (a.viewCount ?? 0));
    return { videos, configured: true };
  } catch {
    return { videos: [], configured: true };
  }
}
