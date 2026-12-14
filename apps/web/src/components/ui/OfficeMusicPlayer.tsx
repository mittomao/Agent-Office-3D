import {
  ChevronDown,
  ChevronUp,
  Monitor,
  Music,
  Pause,
  Play,
  Plus,
  Square,
  Trash2,
  Tv,
  Volume2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  PRESET_MUSIC_TRACKS,
  useMusicStore,
  type MainScreenMode,
} from "../../stores/musicStore";
import { buildYouTubeEmbedUrl, parseYouTubeUrl } from "../../utils/youtube";

const SCREEN_MODES: readonly { id: MainScreenMode; label: string }[] = [
  { id: "auto", label: "Tự động" },
  { id: "youtube", label: "YouTube" },
  { id: "work", label: "Công việc" },
];

export function OfficeMusicPlayer() {
  const isOpen = useMusicStore((s) => s.isOpen);
  const isPlaying = useMusicStore((s) => s.isPlaying);
  const isExpandedVideo = useMusicStore((s) => s.isExpandedVideo);
  const volume = useMusicStore((s) => s.volume);
  const screenMode = useMusicStore((s) => s.screenMode);
  const currentTrackId = useMusicStore((s) => s.currentTrackId);
  const customTracks = useMusicStore((s) => s.customTracks);
  const toggleOpen = useMusicStore((s) => s.toggleOpen);
  const setOpen = useMusicStore((s) => s.setOpen);
  const setPlaying = useMusicStore((s) => s.setPlaying);
  const toggleExpandedVideo = useMusicStore((s) => s.toggleExpandedVideo);
  const setVolume = useMusicStore((s) => s.setVolume);
  const setScreenMode = useMusicStore((s) => s.setScreenMode);
  const selectTrack = useMusicStore((s) => s.selectTrack);
  const addCustomTrack = useMusicStore((s) => s.addCustomTrack);
  const removeCustomTrack = useMusicStore((s) => s.removeCustomTrack);
  const stopMusic = useMusicStore((s) => s.stopMusic);

  const [hasActivated, setHasActivated] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [titleInput, setTitleInput] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const allTracks = useMemo(
    () => [...customTracks, ...PRESET_MUSIC_TRACKS],
    [customTracks],
  );

  const currentTrack = useMemo(
    () => allTracks.find((t) => t.id === currentTrackId) ?? PRESET_MUSIC_TRACKS[0],
    [allTracks, currentTrackId],
  );

  const embedUrl = useMemo(() => {
    if (!currentTrack || !hasActivated) return null;
    const parsed = parseYouTubeUrl(currentTrack.url);
    return parsed ? buildYouTubeEmbedUrl(parsed, true) : null;
  }, [currentTrack, hasActivated]);

  useEffect(() => {
    if (isPlaying && !hasActivated) {
      setHasActivated(true);
    }
  }, [isPlaying, hasActivated]);

  const postYouTubeCommand = (func: string, args: unknown[] = []) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      JSON.stringify({ event: "command", func, args }),
      "https://www.youtube.com",
    );
  };

  useEffect(() => {
    if (!hasActivated) return;
    postYouTubeCommand(isPlaying ? "playVideo" : "pauseVideo");
  }, [isPlaying, hasActivated]);

  useEffect(() => {
    if (!hasActivated) return;
    postYouTubeCommand("setVolume", [volume]);
  }, [volume, hasActivated]);

  const handleTogglePlay = () => {
    if (!hasActivated) {
      setHasActivated(true);
      setPlaying(true);
      return;
    }
    setPlaying(!isPlaying);
  };

  const handleSelectTrack = (trackId: string) => {
    setHasActivated(true);
    selectTrack(trackId, true);
  };

  const handleAddUrl = (e: React.FormEvent) => {
    e.preventDefault();
    setUrlError(null);
    const parsed = parseYouTubeUrl(urlInput);
    if (!parsed) {
      setUrlError("Link YouTube không hợp lệ (hỗ trợ youtube.com, youtu.be, music.youtube.com).");
      return;
    }
    setHasActivated(true);
    addCustomTrack(titleInput.trim() || "Nhạc YouTube tùy chọn", parsed.canonicalUrl);
    setUrlInput("");
    setTitleInput("");
  };

  const handleStop = () => {
    postYouTubeCommand("pauseVideo");
    stopMusic();
    setHasActivated(false);
  };

  return (
    <div className="fixed bottom-16 right-4 z-30 flex flex-col items-end gap-2">
      {/* Expanded Music Drawer */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Trình phát nhạc YouTube văn phòng"
          className="animate-scale-in w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-700/90 bg-[#1A212C]/95 p-3.5 text-xs text-slate-100 shadow-2xl backdrop-blur"
        >
          <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-500/20 text-rose-400">
                <Music className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <div>
                <div className="font-bold text-slate-100">Nhạc nền YouTube</div>
                <div className="text-[10px] text-emerald-400">0 Token · Phát xuyên suốt mọi tab</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
              }}
              aria-label="Thu gọn trình phát nhạc"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Current Track + Transport Controls */}
          {currentTrack && (
            <div className="mb-3 rounded-xl border border-slate-800 bg-[#0F141B] p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-slate-100">{currentTrack.title}</div>
                  <div className="truncate text-[11px] text-slate-400">{currentTrack.subtitle}</div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    aria-label={isPlaying ? "Tạm dừng nhạc" : "Phát nhạc"}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500 text-white transition hover:bg-rose-400"
                  >
                    {isPlaying ? (
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                  {hasActivated && (
                    <button
                      type="button"
                      onClick={handleStop}
                      title="Dừng phát hoàn toàn"
                      aria-label="Dừng phát nhạc"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-[#1A212C] text-slate-300 hover:border-rose-500 hover:text-rose-300"
                    >
                      <Square className="h-3 w-3" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-2.5 flex items-center gap-2">
                <Volume2 className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={volume}
                  onChange={(e) => {
                    setVolume(Number(e.target.value));
                  }}
                  aria-label="Âm lượng nhạc YouTube"
                  className="h-1.5 flex-1 accent-rose-500"
                />
                <span className="w-8 text-right font-mono text-[10px] text-slate-400">
                  {String(volume)}%
                </span>
              </div>
            </div>
          )}

          {/* 3D Main Screen Mode */}
          <div className="mb-3">
            <div className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-slate-400">
              <Monitor className="h-3 w-3" aria-hidden="true" />
              <span>Màn hình chính 3D hiển thị</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {SCREEN_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setScreenMode(m.id);
                  }}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                    screenMode === m.id
                      ? "border-rose-500 bg-rose-500/20 text-rose-300"
                      : "border-slate-700 bg-[#0F141B] text-slate-300 hover:border-slate-500"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Add Custom YouTube Link */}
          <form onSubmit={handleAddUrl} className="mb-3 space-y-1.5">
            <input
              type="url"
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                setUrlError(null);
              }}
              placeholder="Dán link YouTube hoặc Playlist..."
              aria-label="Link YouTube"
              className="w-full rounded-lg border border-slate-700 bg-[#0F141B] px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-rose-500 focus:outline-none"
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                value={titleInput}
                onChange={(e) => {
                  setTitleInput(e.target.value);
                }}
                placeholder="Tên gợi nhớ (tuỳ chọn)"
                aria-label="Tên bài nhạc"
                className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#0F141B] px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-rose-500 focus:outline-none"
              />
              <button
                type="submit"
                className="flex shrink-0 items-center gap-1 rounded-lg bg-[#4C8DF6] px-2.5 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-[#6BA1FA]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Phát</span>
              </button>
            </div>
            {urlError && <p className="text-[11px] text-rose-400">{urlError}</p>}
          </form>

          {/* Playlist */}
          <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-400">
            <span>Kênh nhạc đề xuất & Đã lưu</span>
            <button
              type="button"
              onClick={toggleExpandedVideo}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#4C8DF6] hover:underline"
            >
              <Tv className="h-3 w-3" aria-hidden="true" />
              <span>{isExpandedVideo ? "Ẩn video" : "Hiện video"}</span>
            </button>
          </div>
          <div className="max-h-36 space-y-1 overflow-y-auto pr-0.5">
            {allTracks.map((track) => {
              const active = currentTrack?.id === track.id;
              return (
                <div
                  key={track.id}
                  className={`flex items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 transition ${
                    active
                      ? "border-rose-500/60 bg-rose-500/15 text-slate-100"
                      : "border-slate-800 bg-[#0F141B] text-slate-300 hover:border-slate-700"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectTrack(track.id);
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="truncate text-[11px] font-semibold">{track.title}</div>
                    <div className="truncate text-[10px] text-slate-400">{track.subtitle}</div>
                  </button>
                  {!track.isPreset && (
                    <button
                      type="button"
                      onClick={() => {
                        removeCustomTrack(track.id);
                      }}
                      aria-label={`Xóa ${track.title}`}
                      className="rounded p-1 text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Persistent YouTube Embed Frame (visible when expanded, 1x1 offscreen when minimized so audio continues across tabs) */}
      {embedUrl && (
        <div
          className={
            isExpandedVideo && isOpen
              ? "w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-700 bg-black shadow-2xl"
              : "pointer-events-none fixed -left-[9999px] -top-[9999px] h-px w-px opacity-0"
          }
        >
          <iframe
            ref={iframeRef}
            key={embedUrl}
            src={embedUrl}
            title={currentTrack?.title ?? "YouTube Office Music"}
            allow="autoplay; encrypted-media; picture-in-picture"
            onLoad={() => {
              postYouTubeCommand("setVolume", [volume]);
              if (!isPlaying) {
                postYouTubeCommand("pauseVideo");
              }
            }}
            className="aspect-video w-full border-0"
          />
        </div>
      )}

      {/* Compact Floating Pill */}
      <div className="flex items-center gap-1 rounded-2xl border border-slate-700/90 bg-[#1A212C]/95 p-1 shadow-xl backdrop-blur">
        <button
          type="button"
          onClick={handleTogglePlay}
          aria-label={isPlaying ? "Tạm dừng nhạc nền" : "Phát nhạc nền"}
          className={`flex h-7 w-7 items-center justify-center rounded-xl transition ${
            isPlaying
              ? "bg-rose-500 text-white hover:bg-rose-400"
              : "bg-[#0F141B] text-slate-300 hover:text-white"
          }`}
        >
          {isPlaying ? (
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={toggleOpen}
          className="flex items-center gap-2 rounded-xl px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-[#0F141B]"
        >
          <Music
            className={`h-3.5 w-3.5 ${isPlaying ? "animate-pulse text-rose-400" : "text-slate-400"}`}
            aria-hidden="true"
          />
          <span className="max-w-[140px] truncate">
            {isPlaying && currentTrack ? currentTrack.title : "Nhạc YouTube"}
          </span>
          {isOpen ? (
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          ) : (
            <ChevronUp className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}
