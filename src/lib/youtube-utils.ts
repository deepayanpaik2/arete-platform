export interface YouTubeLecture {
  id: string;
  title: string;
  channelTitle: string;
  publishedAt: string;
  thumbnailUrl: string | null;
  viewCount: number | null;
  durationLabel: string | null;
  watchUrl: string;
  embedUrl: string;
}

export function formatViewCount(views: number | null | undefined): string | null {
  if (views === null || views === undefined || !Number.isFinite(views)) return null;
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1)}M views`;
  if (views >= 1_000) return `${(views / 1_000).toFixed(1)}K views`;
  return `${views} views`;
}

export function parseYouTubeEmbedUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtu.be") {
      const vid = u.pathname.replace(/^\//, "").split("/")[0];
      return vid ? `https://www.youtube-nocookie.com/embed/${vid}` : null;
    }
    if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
      const list = u.searchParams.get("list");
      const v = u.searchParams.get("v");
      if (v) return `https://www.youtube-nocookie.com/embed/${v}`;
      if (u.pathname.startsWith("/embed/")) {
        const id = u.pathname.split("/")[2];
        return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
      }
      if (list) {
        return `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(list)}`;
      }
    }
    return null;
  } catch {
    return null;
  }
}
