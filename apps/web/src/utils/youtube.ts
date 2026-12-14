export interface ParsedYouTubeSource {
  videoId?: string;
  playlistId?: string;
  canonicalUrl: string;
}

const VALID_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
  "www.youtu.be",
]);

const VIDEO_ID_RE = /^[a-zA-Z0-9_-]{6,20}$/;
const PLAYLIST_ID_RE = /^[a-zA-Z0-9_-]{10,64}$/;

/**
 * Parse and validate a YouTube video or playlist URL.
 * Returns null for non-YouTube URLs or malformed IDs.
 */
export function parseYouTubeUrl(rawInput: string): ParsedYouTubeSource | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return null;
  }

  const host = url.hostname.toLowerCase();
  if (!VALID_HOSTS.has(host)) {
    return null;
  }

  const rawList = url.searchParams.get("list");
  const playlistId = rawList && PLAYLIST_ID_RE.test(rawList) ? rawList : undefined;

  let videoId: string | undefined;

  if (host === "youtu.be" || host === "www.youtu.be") {
    const seg = url.pathname.split("/").filter(Boolean)[0];
    if (seg && VIDEO_ID_RE.test(seg)) {
      videoId = seg;
    }
  } else {
    const vParam = url.searchParams.get("v");
    if (vParam && VIDEO_ID_RE.test(vParam)) {
      videoId = vParam;
    } else {
      const parts = url.pathname.split("/").filter(Boolean);
      if (
        (parts[0] === "embed" || parts[0] === "live" || parts[0] === "shorts") &&
        parts[1] &&
        VIDEO_ID_RE.test(parts[1])
      ) {
        videoId = parts[1];
      }
    }
  }

  if (!videoId && !playlistId) {
    return null;
  }

  const canonicalUrl = videoId
    ? `https://www.youtube.com/watch?v=${videoId}${playlistId ? `&list=${playlistId}` : ""}`
    : `https://www.youtube.com/playlist?list=${playlistId ?? ""}`;

  return {
    ...(videoId ? { videoId } : {}),
    ...(playlistId ? { playlistId } : {}),
    canonicalUrl,
  };
}

export function buildYouTubeEmbedUrl(
  source: ParsedYouTubeSource,
  autoplay = true,
): string {
  const params = new URLSearchParams({
    autoplay: autoplay ? "1" : "0",
    enablejsapi: "1",
    rel: "0",
    modestbranding: "1",
  });

  if (source.videoId) {
    if (source.playlistId) {
      params.set("list", source.playlistId);
    }
    return `https://www.youtube.com/embed/${source.videoId}?${params.toString()}`;
  }

  params.set("listType", "playlist");
  params.set("list", source.playlistId ?? "");
  return `https://www.youtube.com/embed/videoseries?${params.toString()}`;
}
