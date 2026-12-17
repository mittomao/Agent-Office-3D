import { create } from "zustand";

export type LightingPreset = "sunset" | "night" | "day";
export type FloorStyle = "walnut" | "oak" | "slate";
export type QualityPreset = "low" | "medium" | "high";

interface PersistedPrefs {
  lightingPreset: LightingPreset;
  floorStyle: FloorStyle;
  qualityPreset: QualityPreset;
  showNeonRugs: boolean;
  soundEnabled: boolean;
  notificationsEnabled: boolean;
}

const STORAGE_KEY = "agent-office-prefs-v1";

const DEFAULT_PREFS: PersistedPrefs = {
  lightingPreset: "sunset",
  floorStyle: "walnut",
  qualityPreset: "high",
  showNeonRugs: true,
  soundEnabled: false,
  notificationsEnabled: false,
};

function loadPrefs(): PersistedPrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<PersistedPrefs>;
    return {
      lightingPreset:
        parsed.lightingPreset === "sunset" ||
        parsed.lightingPreset === "night" ||
        parsed.lightingPreset === "day"
          ? parsed.lightingPreset
          : DEFAULT_PREFS.lightingPreset,
      floorStyle:
        parsed.floorStyle === "walnut" ||
        parsed.floorStyle === "oak" ||
        parsed.floorStyle === "slate"
          ? parsed.floorStyle
          : DEFAULT_PREFS.floorStyle,
      qualityPreset:
        parsed.qualityPreset === "low" ||
        parsed.qualityPreset === "medium" ||
        parsed.qualityPreset === "high"
          ? parsed.qualityPreset
          : DEFAULT_PREFS.qualityPreset,
      showNeonRugs:
        typeof parsed.showNeonRugs === "boolean"
          ? parsed.showNeonRugs
          : DEFAULT_PREFS.showNeonRugs,
      soundEnabled:
        typeof parsed.soundEnabled === "boolean"
          ? parsed.soundEnabled
          : DEFAULT_PREFS.soundEnabled,
      notificationsEnabled:
        typeof parsed.notificationsEnabled === "boolean"
          ? parsed.notificationsEnabled
          : DEFAULT_PREFS.notificationsEnabled,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function savePrefs(prefs: PersistedPrefs): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

interface OfficeThemeState extends PersistedPrefs {
  setLightingPreset: (preset: LightingPreset) => void;
  setFloorStyle: (style: FloorStyle) => void;
  setQualityPreset: (preset: QualityPreset) => void;
  toggleNeonRugs: () => void;
  toggleSound: () => void;
  setNotificationsEnabled: (enabled: boolean) => void;
}

const initial = loadPrefs();

export const useOfficeThemeStore = create<OfficeThemeState>((set, get) => ({
  ...initial,
  setLightingPreset: (lightingPreset) => {
    set({ lightingPreset });
    savePrefs({ ...get(), lightingPreset });
  },
  setFloorStyle: (floorStyle) => {
    set({ floorStyle });
    savePrefs({ ...get(), floorStyle });
  },
  setQualityPreset: (qualityPreset) => {
    set({ qualityPreset });
    savePrefs({ ...get(), qualityPreset });
  },
  toggleNeonRugs: () => {
    const showNeonRugs = !get().showNeonRugs;
    set({ showNeonRugs });
    savePrefs({ ...get(), showNeonRugs });
  },
  toggleSound: () => {
    const soundEnabled = !get().soundEnabled;
    set({ soundEnabled });
    savePrefs({ ...get(), soundEnabled });
  },
  setNotificationsEnabled: (notificationsEnabled) => {
    set({ notificationsEnabled });
    savePrefs({ ...get(), notificationsEnabled });
  },
}));
