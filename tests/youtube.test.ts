import { describe, it, expect } from "vitest";
import { formatViewCount, parseYouTubeEmbedUrl } from "@/lib/youtube-utils";

describe("youtube utilities", () => {
  it("parses standard youtube.com watch URLs to privacy-enhanced embed URLs", () => {
    expect(parseYouTubeEmbedUrl("https://www.youtube.com/watch?v=1A_CAkYt3GY")).toBe(
      "https://www.youtube-nocookie.com/embed/1A_CAkYt3GY"
    );
  });

  it("parses youtu.be short URLs and playlist URLs", () => {
    expect(parseYouTubeEmbedUrl("https://youtu.be/0U9KDQnIsKc")).toBe(
      "https://www.youtube-nocookie.com/embed/0U9KDQnIsKc"
    );
    expect(
      parseYouTubeEmbedUrl("https://www.youtube.com/playlist?list=PL8dPuuaLjXtNgK6MZucdYldNkMybYIHKR")
    ).toBe(
      "https://www.youtube-nocookie.com/embed/videoseries?list=PL8dPuuaLjXtNgK6MZucdYldNkMybYIHKR"
    );
  });

  it("rejects non-YouTube or malformed URLs", () => {
    expect(parseYouTubeEmbedUrl("https://example.org/video.mp4")).toBeNull();
    expect(parseYouTubeEmbedUrl("not-a-url")).toBeNull();
    expect(parseYouTubeEmbedUrl(null)).toBeNull();
  });

  it("formats view counts cleanly", () => {
    expect(formatViewCount(2_450_000)).toBe("2.5M views");
    expect(formatViewCount(18_400)).toBe("18.4K views");
    expect(formatViewCount(420)).toBe("420 views");
    expect(formatViewCount(null)).toBeNull();
  });
});
