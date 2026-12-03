import type { EventEnvelope, TaskUpdateEvent } from "@agent-office/protocol";
import { create } from "zustand";

export type ConnectionStatus = "connecting" | "connected" | "disconnected" | "error";

const MAX_EVENTS = 200;

interface EventStoreState {
  status: ConnectionStatus;
  events: EventEnvelope[];
  lastSeq: number;
  tasks: Record<string, TaskUpdateEvent>;
  invalidCount: number;
  setStatus: (status: ConnectionStatus) => void;
  addEvent: (envelope: EventEnvelope) => void;
  incrementInvalid: () => void;
  clearEvents: () => void;
}

export const useEventStore = create<EventStoreState>((set) => ({
  status: "disconnected",
  events: [],
  lastSeq: 0,
  tasks: {},
  invalidCount: 0,
  setStatus: (status) => {
    set({ status });
  },
  addEvent: (envelope) => {
    set((state) => {
      if (state.events.some((existing) => existing.id === envelope.id)) {
        return state;
      }
      const nextEvents = [envelope, ...state.events].slice(0, MAX_EVENTS);
      const nextLastSeq = Math.max(state.lastSeq, envelope.seq);
      const nextTasks =
        envelope.event.type === "task.update"
          ? { ...state.tasks, [envelope.event.taskId]: envelope.event }
          : state.tasks;

      return {
        events: nextEvents,
        lastSeq: nextLastSeq,
        tasks: nextTasks,
      };
    });
  },
  incrementInvalid: () => {
    set((state) => ({ invalidCount: state.invalidCount + 1 }));
  },
  clearEvents: () => {
    set({ events: [], lastSeq: 0, tasks: {}, invalidCount: 0 });
  },
}));
