import { create } from "zustand";

export type MainScreenMode = "auto" | "youtube" | "work";

export interface MusicTrack {
  id: string;
  title: string;
  subtitle: string;
  url: string;
  isPreset?: boolean;
}

export const PRESET_MUSIC_TRACKS: readonly MusicTrack[] = [
  {
    id: "preset-lofi-girl",
    title: "Lofi Hip Hop Radio",
    subtitle: "Nhạc Lofi tập trung làm việc",
    url: "https://www.youtube.com/watch?v=jfKfPfyJRdk",
    isPreset: true,
  },
  {
    id: "preset-chillhop",
    title: "Chillhop Radio",
    subtitle: "Jazzy & Lofi Beats nhẹ nhàng",
    url: "https://www.youtube.com/watch?v=5yx6BWlEVcY",
    isPreset: true,
  },
  {
    id: "preset-jazz-coffee",
    title: "Jazz Coffee Shop",
    subtitle: "Piano & Jazz quán cà phê thư giãn",
    url: "https://www.youtube.com/watch?v=Dx5qFachd3A",
    isPreset: true,
  },
  {
    id: "preset-synthwave",
    title: "Synthwave Focus",
    subtitle: "Nhạc điện tử nhẹ tăng nhịp làm việc",
    url: "https://www.youtube.com/watch?v=4xDzrJKXOOY",
    isPreset: true,
  },
];

interface PersistedMusicPrefs {
  volume: number;
  screenMode: MainScreenMode;
  customTracks: MusicTrack[];
  currentTrackId: string;
}

const STORAGE_KEY = "agent-office-music-v1";

const DEFAULT_PREFS: PersistedMusicPrefs = {
  volume: 45,
  screenMode: "auto",
  customTracks: [],
  currentTrackId: PRESET_MUSIC_TRACKS[0]?.id ?? "preset-lofi-girl",
};

function loadMusicPrefs(): PersistedMusicPrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<PersistedMusicPrefs>;
    const customTracks = Array.isArray(parsed.customTracks)
      ? parsed.customTracks.filter(
          (t): t is MusicTrack =>
            Boolean(t) &&
            typeof t.id === "string" &&
            typeof t.title === "string" &&
            typeof t.url === "string",
        )
      : [];
    return {
      volume:
        typeof parsed.volume === "number" && parsed.volume >= 0 && parsed.volume <= 100
          ? Math.round(parsed.volume)
          : DEFAULT_PREFS.volume,
      screenMode:
        parsed.screenMode === "auto" ||
        parsed.screenMode === "youtube" ||
        parsed.screenMode === "work"
          ? parsed.screenMode
          : DEFAULT_PREFS.screenMode,
      customTracks,
      currentTrackId:
        typeof parsed.currentTrackId === "string"
          ? parsed.currentTrackId
          : DEFAULT_PREFS.currentTrackId,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function saveMusicPrefs(prefs: PersistedMusicPrefs): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

interface MusicStoreState extends PersistedMusicPrefs {
  isOpen: boolean;
  isPlaying: boolean;
  isExpandedVideo: boolean;
  setOpen: (open: boolean) => void;
  toggleOpen: () => void;
  setPlaying: (playing: boolean) => void;
  toggleExpandedVideo: () => void;
  setVolume: (volume: number) => void;
  setScreenMode: (mode: MainScreenMode) => void;
  selectTrack: (trackId: string, autoplay?: boolean) => void;
  addCustomTrack: (title: string, url: string) => MusicTrack;
  removeCustomTrack: (trackId: string) => void;
  stopMusic: () => void;
}

const initial = loadMusicPrefs();

function persistFromState(state: MusicStoreState): void {
  saveMusicPrefs({
    volume: state.volume,
    screenMode: state.screenMode,
    customTracks: state.customTracks,
    currentTrackId: state.currentTrackId,
  });
}

export const useMusicStore = create<MusicStoreState>((set, get) => ({
  ...initial,
  isOpen: false,
  isPlaying: false,
  isExpandedVideo: false,
  setOpen: (isOpen) => {
    set({ isOpen });
  },
  toggleOpen: () => {
    set((s) => ({ isOpen: !s.isOpen }));
  },
  setPlaying: (isPlaying) => {
    set({ isPlaying });
  },
  toggleExpandedVideo: () => {
    set((s) => ({ isExpandedVideo: !s.isExpandedVideo }));
  },
  setVolume: (volume) => {
    const clamped = Math.max(0, Math.min(100, Math.round(volume)));
    set({ volume: clamped });
    persistFromState({ ...get(), volume: clamped });
  },
  setScreenMode: (screenMode) => {
    set({ screenMode });
    persistFromState({ ...get(), screenMode });
  },
  selectTrack: (trackId, autoplay = true) => {
    set({ currentTrackId: trackId, isPlaying: autoplay });
    persistFromState({ ...get(), currentTrackId: trackId });
  },
  addCustomTrack: (title, url) => {
    const newTrack: MusicTrack = {
      id: `custom-${String(Date.now())}`,
      title: title.trim() || "Nhạc YouTube tùy chọn",
      subtitle: "Kênh tự thêm",
      url,
      isPreset: false,
    };
    const customTracks = [newTrack, ...get().customTracks].slice(0, 12);
    set({ customTracks, currentTrackId: newTrack.id, isPlaying: true });
    persistFromState({ ...get(), customTracks, currentTrackId: newTrack.id });
    return newTrack;
  },
  removeCustomTrack: (trackId) => {
    const customTracks = get().customTracks.filter((t) => t.id !== trackId);
    const nextCurrent =
      get().currentTrackId === trackId
        ? (PRESET_MUSIC_TRACKS[0]?.id ?? "preset-lofi-girl")
        : get().currentTrackId;
    set({ customTracks, currentTrackId: nextCurrent });
    persistFromState({ ...get(), customTracks, currentTrackId: nextCurrent });
  },
  stopMusic: () => {
    set({ isPlaying: false });
  },
}));
