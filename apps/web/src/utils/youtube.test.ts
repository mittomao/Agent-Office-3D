import { describe, expect, it } from "vitest";
import { buildYouTubeEmbedUrl, parseYouTubeUrl } from "./youtube";

describe("YouTube URL parser", () => {
  it("parses standard, short, music, live, and playlist YouTube URLs", () => {
    expect(parseYouTubeUrl("https://www.youtube.com/watch?v=jfKfPfyJRdk")).toEqual({
      videoId: "jfKfPfyJRdk",
      canonicalUrl: "https://www.youtube.com/watch?v=jfKfPfyJRdk",
    });

    expect(parseYouTubeUrl("https://youtu.be/5yx6BWlEVcY?t=30")).toEqual({
      videoId: "5yx6BWlEVcY",
      canonicalUrl: "https://www.youtube.com/watch?v=5yx6BWlEVcY",
    });

    expect(parseYouTubeUrl("https://music.youtube.com/watch?v=Dx5qFachd3A&list=PL1234567890abcd")).toEqual({
      videoId: "Dx5qFachd3A",
      playlistId: "PL1234567890abcd",
      canonicalUrl: "https://www.youtube.com/watch?v=Dx5qFachd3A&list=PL1234567890abcd",
    });

    expect(parseYouTubeUrl("https://www.youtube.com/playlist?list=PL1234567890abcd")).toEqual({
      playlistId: "PL1234567890abcd",
      canonicalUrl: "https://www.youtube.com/playlist?list=PL1234567890abcd",
    });
  });

  it("rejects non-YouTube URLs and unsafe protocols", () => {
    expect(parseYouTubeUrl("javascript:alert(1)")).toBeNull();
    expect(parseYouTubeUrl("https://evil.example.com/watch?v=jfKfPfyJRdk")).toBeNull();
    expect(parseYouTubeUrl("not a url")).toBeNull();
  });

  it("builds safe embed URLs with JS API enabled", () => {
    const parsed = parseYouTubeUrl("https://youtu.be/jfKfPfyJRdk");
    expect(parsed).not.toBeNull();
    if (!parsed) return;
    const embed = buildYouTubeEmbedUrl(parsed, true);
    expect(embed).toContain("https://www.youtube.com/embed/jfKfPfyJRdk");
    expect(embed).toContain("enablejsapi=1");
    expect(embed).toContain("autoplay=1");
  });
});
