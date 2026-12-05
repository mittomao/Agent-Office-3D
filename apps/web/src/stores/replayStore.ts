import type { EventEnvelope } from "@agent-office/protocol";
import { create } from "zustand";

export type ReplaySpeed = 1 | 2 | 4;

interface ReplayStoreState {
  isReplaying: boolean;
  isPaused: boolean;
  speed: ReplaySpeed;
  taskTitle: string;
  events: EventEnvelope[];
  currentIndex: number;
  startReplay: (taskTitle: string, events: EventEnvelope[]) => void;
  togglePause: () => void;
  setSpeed: (speed: ReplaySpeed) => void;
  advanceIndex: () => void;
  restartReplay: () => void;
  stopReplay: () => void;
}

export const useReplayStore = create<ReplayStoreState>((set) => ({
  isReplaying: false,
  isPaused: false,
  speed: 1,
  taskTitle: "",
  events: [],
  currentIndex: 0,
  startReplay: (taskTitle, events) => {
    const sorted = [...events].sort((a, b) => a.seq - b.seq);
    set({
      isReplaying: true,
      isPaused: false,
      taskTitle,
      events: sorted,
      currentIndex: 0,
    });
  },
  togglePause: () => {
    set((s) => ({ isPaused: !s.isPaused }));
  },
  setSpeed: (speed) => {
    set({ speed });
  },
  advanceIndex: () => {
    set((s) => {
      if (s.currentIndex >= s.events.length) {
        return { isPaused: true };
      }
      return { currentIndex: s.currentIndex + 1 };
    });
  },
  restartReplay: () => {
    set({ currentIndex: 0, isPaused: false });
  },
  stopReplay: () => {
    set({
      isReplaying: false,
      isPaused: false,
      taskTitle: "",
      events: [],
      currentIndex: 0,
    });
  },
}));
